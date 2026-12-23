import { and, asc, eq, lte } from 'drizzle-orm';
import { parseLevels } from '../levels.ts';
import {
	averageScore,
	lastDay,
	reportPeriods,
	type PastReport,
	type ReportHistory,
	type ReportQuery,
	type ReportRow,
	type ReportSheet
} from '../report.ts';
import { athletes, teams } from './db/schema.ts';
import type { Database } from './db/types.ts';
import { sampleReport } from './rapor-mock.ts';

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

export interface ReportScope {
	/** Wajib diisi bila yang membuka adalah pelatih. */
	coachId?: string;
	sample: boolean;
}

/** Anak aktif yang sudah bergabung pada bulan itu. */
export async function listReports(
	db: Database,
	clubId: string,
	{ period, teamId }: ReportQuery,
	{ coachId, sample }: ReportScope
): Promise<ReportRow[]> {
	const rows = await db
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
	return rows
		.map((row) => {
			const saved = sample ? sampleReport(row.athleteId, period) : null;
			const average = averageScore(saved?.scores ?? {});
			return { ...row, report: saved && average ? { level: saved.level, average } : null };
		})
		.sort((a, b) => compare(a.name, b.name));
}

/** Undefined bila anak itu tidak boleh dilihat atau belum bergabung pada bulan itu. */
export async function getReportSheet(
	db: Database,
	clubId: string,
	athleteId: string,
	period: string,
	scope: ReportScope
): Promise<ReportSheet | undefined> {
	const rows = await listReports(db, clubId, { period, teamId: null }, scope);
	const row = rows.find((r) => r.athleteId === athleteId);
	if (!row) return undefined;
	const { name, teamName } = row;
	const saved = scope.sample ? sampleReport(athleteId, period) : null;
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
		filled: saved !== null
	};
}

/**
 * Pengurus tetap bisa membuka riwayat anak yang sudah nonaktif.
 * Pelatih hanya anak aktif di kelompok yang sekarang dibinanya.
 */
export async function getReportHistory(
	db: Database,
	clubId: string,
	athleteId: string,
	today: string,
	{ coachId, sample }: ReportScope
): Promise<ReportHistory | undefined> {
	const [row] = await db
		.select({
			id: athletes.id,
			name: athletes.fullName,
			teamName: teams.name,
			status: athletes.status,
			joinedAt: athletes.joinedAt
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
	const { status, joinedAt, ...athlete } = row;
	const reports: PastReport[] = [];
	for (const period of sample ? reportPeriods(today) : []) {
		const saved = joinedAt <= lastDay(period) ? sampleReport(athleteId, period) : null;
		const average = averageScore(saved?.scores ?? {});
		if (saved && average) reports.push({ period, average, ...saved });
	}
	return { athlete: { ...athlete, isActive: status === 'aktif' }, reports };
}
