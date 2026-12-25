import { and, asc, desc, eq, gt, lte, or, sql, type SQL } from 'drizzle-orm';
import { parseLevels } from '../levels.ts';
import {
	aspects,
	averageScore,
	lastDay,
	MAX_NOTE,
	missingAspects,
	type PastReport,
	type ReportHistory,
	type ReportInput,
	type ReportQuery,
	type ReportRow,
	type ReportSheet
} from '../report.ts';
import { assessmentItems, assessments, athletes, coaches, teams } from './db/schema.ts';
import type { Database } from './db/types.ts';

const compare = new Intl.Collator('id', { numeric: true }).compare;

/** Pelatih hanya mendapat kelompok yang dibinanya. */
export async function getReportTeams(db: Database, clubId: string, coachId?: string) {
	return db
		.select({ id: teams.id, name: teams.name })
		.from(teams)
		.where(
			and(
				eq(teams.clubId, clubId),
				eq(teams.isActive, true),
				coachId ? eq(teams.coachId, coachId) : undefined
			)
		)
		.orderBy(asc(teams.name), asc(teams.id));
}

const splitPeriod = (period: string) => {
	const [periodYear, periodMonth] = period.split('-').map(Number);
	return { periodYear, periodMonth };
};

const inPeriod = (period: string) => {
	const { periodYear, periodMonth } = splitPeriod(period);
	return and(eq(assessments.periodYear, periodYear), eq(assessments.periodMonth, periodMonth));
};

/** Rapor yang tersimpan, terbaru lebih dulu. */
async function storedReports(db: Database, clubId: string, filter: SQL | undefined) {
	const rows = await db
		.select({
			id: assessments.id,
			athleteId: assessments.athleteId,
			year: assessments.periodYear,
			month: assessments.periodMonth,
			level: assessments.level,
			note: assessments.overallNote,
			aspect: assessmentItems.aspect,
			score: assessmentItems.score
		})
		.from(assessments)
		.innerJoin(assessmentItems, eq(assessmentItems.assessmentId, assessments.id))
		.where(and(eq(assessments.clubId, clubId), filter))
		.orderBy(desc(assessments.periodYear), desc(assessments.periodMonth));
	const reports = new Map<string, Omit<PastReport, 'average'> & { athleteId: string }>();
	for (const { id, athleteId, year, month, level, note, aspect, score } of rows) {
		const period = `${year}-${String(month).padStart(2, '0')}`;
		const report = reports.get(id) ?? { athleteId, period, level, note: note ?? '', scores: {} };
		const known = aspects.find((a) => a.id === aspect);
		if (known) report.scores[known.id] = score;
		reports.set(id, report);
	}
	return [...reports.values()].map((r) => ({ ...r, average: averageScore(r.scores) ?? 0 }));
}

/** Anak aktif yang sudah bergabung pada bulan itu. */
export async function listReports(
	db: Database,
	clubId: string,
	{ period, teamId }: ReportQuery,
	/** Wajib diisi bila yang membuka adalah pelatih. */
	coachId?: string
): Promise<ReportRow[]> {
	const select = db
		.select({ athleteId: athletes.id, name: athletes.fullName, teamName: teams.name })
		.from(athletes)
		.leftJoin(teams, eq(teams.id, athletes.teamId))
		.where(
			and(
				eq(athletes.clubId, clubId),
				eq(athletes.status, 'aktif'),
				lte(athletes.joinedAt, lastDay(period)),
				teamId ? eq(athletes.teamId, teamId) : undefined,
				coachId ? and(eq(teams.coachId, coachId), eq(teams.isActive, true)) : undefined
			)
		);
	const [rows, reports] = await Promise.all([select, storedReports(db, clubId, inPeriod(period))]);
	const saved = new Map(reports.map(({ athleteId, level, average }) => [athleteId, { level, average }]));
	return rows
		.map((row) => ({ ...row, report: saved.get(row.athleteId) ?? null }))
		.sort((a, b) => compare(a.name, b.name));
}

/** Undefined bila anak itu tidak boleh dilihat atau belum bergabung pada bulan itu. */
export async function getReportSheet(
	db: Database,
	clubId: string,
	athleteId: string,
	period: string,
	coachId?: string
): Promise<ReportSheet | undefined> {
	const rows = await listReports(db, clubId, { period, teamId: null }, coachId);
	const row = rows.find((r) => r.athleteId === athleteId);
	if (!row) return undefined;
	const { name, teamName } = row;
	const filter = and(eq(assessments.athleteId, athleteId), inPeriod(period));
	const [saved] = await storedReports(db, clubId, filter);
	const [detail] = await db
		.select({ currentLevel: athletes.currentLevel, levelName: teams.levelName })
		.from(athletes)
		.leftJoin(teams, eq(teams.id, athletes.teamId))
		.where(and(eq(athletes.clubId, clubId), eq(athletes.id, athleteId)));
	return {
		athleteId,
		name,
		teamName,
		scores: saved?.scores ?? {},
		levels: parseLevels(detail?.levelName ?? null),
		level: saved?.level ?? detail?.currentLevel ?? null,
		note: saved?.note ?? '',
		filled: saved !== undefined
	};
}

/**
 * Membuat rapor bulan itu atau memperbaruinya. False bila isiannya belum lengkap.
 * Panggil setelah `getReportSheet`, yang memastikan anak ini boleh dinilai oleh pengisinya.
 */
export async function saveReport(
	db: Database,
	clubId: string,
	athleteId: string,
	period: string,
	{ scores, level, note }: ReportInput,
	coachId?: string
): Promise<boolean> {
	if (missingAspects(scores).length > 0 || !level || note.length > MAX_NOTE) return false;
	const { periodYear, periodMonth } = splitPeriod(period);
	return db.transaction(async (tx) => {
		// Dikunci supaya level terkini tetap benar saat dua rapor anak ini disimpan bersamaan.
		const own = and(eq(athletes.clubId, clubId), eq(athletes.id, athleteId));
		const [athlete] = await tx.select({ id: athletes.id }).from(athletes).where(own).for('update');
		if (!athlete) return false;

		const [{ id: assessmentId }] = await tx
			.insert(assessments)
			.values({ clubId, athleteId, coachId, periodYear, periodMonth, level, overallNote: note || null })
			.onConflictDoUpdate({
				target: [assessments.athleteId, assessments.periodYear, assessments.periodMonth],
				set: {
					level: sql`excluded.level`,
					overallNote: sql`excluded.overall_note`,
					// Perbaikan oleh pengurus tidak menghapus nama pelatih penilainya.
					coachId: sql`coalesce(excluded.coach_id, ${assessments.coachId})`
				}
			})
			.returning({ id: assessments.id });
		await tx
			.insert(assessmentItems)
			.values(Object.entries(scores).map(([aspect, score]) => ({ assessmentId, aspect, score })))
			.onConflictDoUpdate({
				target: [assessmentItems.assessmentId, assessmentItems.aspect],
				set: { score: sql`excluded.score` }
			});

		// Memperbaiki rapor lama tidak menurunkan level yang sudah ditetapkan rapor yang lebih baru.
		const newer = await tx.$count(
			assessments,
			and(
				eq(assessments.athleteId, athleteId),
				or(
					gt(assessments.periodYear, periodYear),
					and(eq(assessments.periodYear, periodYear), gt(assessments.periodMonth, periodMonth))
				)
			)
		);
		if (newer === 0) await tx.update(athletes).set({ currentLevel: level }).where(own);
		return true;
	});
}

/** Satu rapor lengkap dengan nama anak dan pelatih penilainya. Hak baca diperiksa pemanggil. */
export async function getReport(db: Database, clubId: string, athleteId: string, period: string) {
	if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(period)) return undefined;
	const filter = and(eq(assessments.athleteId, athleteId), inPeriod(period));
	const [[report], [about]] = await Promise.all([
		storedReports(db, clubId, filter),
		db
			.select({ name: athletes.fullName, coachName: coaches.name })
			.from(assessments)
			.innerJoin(athletes, eq(athletes.id, assessments.athleteId))
			.leftJoin(coaches, eq(coaches.id, assessments.coachId))
			.where(and(eq(assessments.clubId, clubId), filter))
	]);
	return report && about ? { ...about, ...report } : undefined;
}

/**
 * Pengurus tetap bisa membuka riwayat anak yang sudah nonaktif.
 * Pelatih hanya anak aktif di kelompok yang sekarang dibinanya.
 */
export async function getReportHistory(
	db: Database,
	clubId: string,
	athleteId: string,
	coachId?: string
): Promise<ReportHistory | undefined> {
	const [row] = await db
		.select({
			id: athletes.id,
			name: athletes.fullName,
			teamName: teams.name,
			status: athletes.status
		})
		.from(athletes)
		.leftJoin(teams, eq(teams.id, athletes.teamId))
		.where(
			and(
				eq(athletes.clubId, clubId),
				eq(athletes.id, athleteId),
				coachId
					? and(
							eq(athletes.status, 'aktif'),
							eq(teams.coachId, coachId),
							eq(teams.isActive, true)
						)
					: undefined
			)
		);
	if (!row) return undefined;
	const { status, ...athlete } = row;
	const reports = await storedReports(db, clubId, eq(assessments.athleteId, athleteId));
	return {
		athlete: { ...athlete, isActive: status === 'aktif' },
		reports: reports.map(({ athleteId: _, ...report }) => report)
	};
}
