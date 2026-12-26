import { and, asc, desc, eq, gte, lte, sql } from 'drizzle-orm';
import { archiveRange } from '../archive.ts';
import type { ArchivedInvoice, ArchivedReport, ArchivedSession, ArchiveQuery } from '../archive.ts';
import type { AttendedSession } from '../parent.ts';
import { assessmentItems, assessments, athletes, attendances, invoices, payments, teams, trainingSessions, users } from './db/schema.ts';
import type { Database } from './db/types.ts';
import { selectInvoices } from './tagihan.ts';

const compare = new Intl.Collator('id', { numeric: true }).compare;

/** Termasuk kelompok nonaktif, karena riwayatnya tetap perlu dibuka. */
export async function getArchiveTeams(db: Database, clubId: string) {
	const rows = await db
		.select({ id: teams.id, name: teams.name, isActive: teams.isActive })
		.from(teams)
		.where(eq(teams.clubId, clubId))
		.orderBy(desc(teams.isActive), asc(teams.name), asc(teams.id));
	return rows.map(({ id, name, isActive }) => ({ id, name: isActive ? name : `${name} (nonaktif)` }));
}

/** Termasuk anak nonaktif, dengan kelompoknya sekarang. */
export async function getArchiveAthletes(db: Database, clubId: string) {
	const rows = await db
		.select({
			id: athletes.id,
			name: athletes.fullName,
			teamId: athletes.teamId,
			status: athletes.status
		})
		.from(athletes)
		.where(eq(athletes.clubId, clubId));
	return rows
		.map(({ status, name, ...row }) => ({
			...row,
			name: status === 'aktif' ? name : `${name} (nonaktif)`
		}))
		.sort((a, b) => compare(a.name, b.name));
}

const sessionYear = sql<number>`extract(year from ${trainingSessions.date})::int`;

/** Tahun yang punya absensi, terbaru dulu. */
export async function getAttendanceYears(db: Database, clubId: string) {
	const rows = await db
		.selectDistinct({ year: sessionYear.as('year') })
		.from(trainingSessions)
		.innerJoin(attendances, eq(attendances.sessionId, trainingSessions.id))
		.where(eq(trainingSessions.clubId, clubId));
	return rows.map((r) => r.year).sort((a, b) => b - a);
}

const countOf = (status: string) =>
	sql<number>`(count(*) filter (where ${attendances.status} = ${status}))::int`;

/** Sesi yang sudah diabsen, terbaru dulu. Bila satu anak dipilih, hitungannya hanya anak itu. */
export async function listArchivedSessions(
	db: Database,
	clubId: string,
	{ year, month, teamId, athleteId }: ArchiveQuery
): Promise<ArchivedSession[]> {
	const { from, to } = archiveRange({ year, month });
	return db
		.select({
			id: trainingSessions.id,
			date: trainingSessions.date,
			startTime: trainingSessions.startTime,
			title: trainingSessions.title,
			teamName: teams.name,
			counts: {
				hadir: countOf('hadir'),
				izin: countOf('izin'),
				sakit: countOf('sakit'),
				alpa: countOf('alpa')
			}
		})
		.from(trainingSessions)
		.innerJoin(teams, eq(teams.id, trainingSessions.teamId))
		.innerJoin(attendances, eq(attendances.sessionId, trainingSessions.id))
		.where(
			and(
				eq(trainingSessions.clubId, clubId),
				gte(trainingSessions.date, from),
				lte(trainingSessions.date, to),
				teamId ? eq(trainingSessions.teamId, teamId) : undefined,
				athleteId ? eq(attendances.athleteId, athleteId) : undefined
			)
		)
		.groupBy(trainingSessions.id, teams.name)
		.orderBy(desc(trainingSessions.date), desc(trainingSessions.startTime), asc(trainingSessions.id));
}

/** Semua kehadiran anak ini, terbaru dulu, termasuk dari kelompok lamanya. Anak nonaktif tetap bisa dibuka. */
export async function getAthleteAttendance(db: Database, clubId: string, athleteId: string) {
	const [athlete] = await db
		.select({ id: athletes.id, name: athletes.fullName, teamName: teams.name, status: athletes.status })
		.from(athletes)
		.leftJoin(teams, eq(teams.id, athletes.teamId))
		.where(and(eq(athletes.clubId, clubId), eq(athletes.id, athleteId)));
	if (!athlete) return undefined;
	const sessions: AttendedSession[] = await db
		.select({
			id: trainingSessions.id,
			title: trainingSessions.title,
			teamName: teams.name,
			date: trainingSessions.date,
			startTime: trainingSessions.startTime,
			status: attendances.status
		})
		.from(attendances)
		.innerJoin(trainingSessions, eq(trainingSessions.id, attendances.sessionId))
		.innerJoin(teams, eq(teams.id, trainingSessions.teamId))
		.where(and(eq(trainingSessions.clubId, clubId), eq(attendances.athleteId, athleteId)))
		.orderBy(desc(trainingSessions.date), desc(trainingSessions.startTime), asc(trainingSessions.id));
	return { athlete, sessions };
}

/** Tahun yang punya tagihan, terbaru dulu. */
export async function getInvoiceYears(db: Database, clubId: string) {
	const rows = await db
		.selectDistinct({ year: invoices.periodYear })
		.from(invoices)
		.where(eq(invoices.clubId, clubId));
	return rows.map((r) => r.year).sort((a, b) => b - a);
}

/** Dikelompokkan menurut bulan tagihan, bukan tanggal bayar. Kelompok anak adalah kelompoknya sekarang. */
export async function listArchivedInvoices(
	db: Database,
	clubId: string,
	{ year, month, teamId, athleteId }: ArchiveQuery
): Promise<ArchivedInvoice[]> {
	const filter = and(
		eq(invoices.clubId, clubId),
		eq(invoices.periodYear, year),
		month ? eq(invoices.periodMonth, month) : undefined,
		athleteId ? eq(athletes.id, athleteId) : undefined,
		teamId ? eq(athletes.teamId, teamId) : undefined
	);
	const [rows, paid] = await Promise.all([
		selectInvoices(db).where(filter),
		db
			.select({
				invoiceId: payments.invoiceId,
				id: payments.id,
				amount: payments.amount,
				paidAt: payments.paidAt,
				method: payments.method
			})
			.from(payments)
			.innerJoin(invoices, eq(invoices.id, payments.invoiceId))
			.innerJoin(athletes, eq(athletes.id, invoices.athleteId))
			.where(filter)
			.orderBy(asc(payments.paidAt), asc(payments.createdAt))
	]);
	const byInvoice = new Map<string, ArchivedInvoice['payments']>();
	for (const { invoiceId, ...payment } of paid) {
		byInvoice.set(invoiceId, [...(byInvoice.get(invoiceId) ?? []), payment]);
	}
	return rows
		.map((row) => ({ ...row, payments: byInvoice.get(row.id) ?? [] }))
		.sort((a, b) => b.periodMonth - a.periodMonth || compare(a.athleteName, b.athleteName));
}

/** Pembayaran satu tagihan, terbaru dulu. Nama pencatat kosong bila akunnya sudah dihapus. */
export async function getInvoicePayments(db: Database, clubId: string, invoiceId: string) {
	return db
		.select({
			id: payments.id,
			amount: payments.amount,
			paidAt: payments.paidAt,
			method: payments.method,
			note: payments.note,
			recordedBy: users.name
		})
		.from(payments)
		.innerJoin(invoices, eq(invoices.id, payments.invoiceId))
		.leftJoin(users, eq(users.id, payments.recordedBy))
		.where(and(eq(invoices.clubId, clubId), eq(payments.invoiceId, invoiceId)))
		.orderBy(desc(payments.paidAt), desc(payments.createdAt));
}

/** Tahun yang punya rapor, terbaru dulu. */
export async function getReportYears(db: Database, clubId: string) {
	const rows = await db
		.selectDistinct({ year: assessments.periodYear })
		.from(assessments)
		.where(eq(assessments.clubId, clubId));
	return rows.map((r) => r.year).sort((a, b) => b - a);
}

/** Bulan terbaru dulu, lalu nama anak. Kelompok anak adalah kelompoknya sekarang. */
export async function listArchivedReports(
	db: Database,
	clubId: string,
	{ year, month, teamId, athleteId }: ArchiveQuery
): Promise<ArchivedReport[]> {
	const rows = await db
		.select({
			id: assessments.id,
			athleteId: assessments.athleteId,
			athleteName: athletes.fullName,
			teamName: teams.name,
			month: assessments.periodMonth,
			level: assessments.level,
			average: sql<number>`avg(${assessmentItems.score})::float8`
		})
		.from(assessments)
		.innerJoin(assessmentItems, eq(assessmentItems.assessmentId, assessments.id))
		.innerJoin(athletes, eq(athletes.id, assessments.athleteId))
		.leftJoin(teams, eq(teams.id, athletes.teamId))
		.where(
			and(
				eq(assessments.clubId, clubId),
				eq(assessments.periodYear, year),
				month ? eq(assessments.periodMonth, month) : undefined,
				athleteId ? eq(athletes.id, athleteId) : undefined,
				teamId ? eq(athletes.teamId, teamId) : undefined
			)
		)
		.groupBy(assessments.id, athletes.fullName, teams.name);
	return rows
		.sort((a, b) => b.month - a.month || compare(a.athleteName, b.athleteName))
		.map(({ month, ...row }) => ({ ...row, period: `${year}-${String(month).padStart(2, '0')}` }));
}

/** Siapa saja yang mengisi absensi sesi ini dan kapan terakhir diubah. Akun yang sudah dihapus tidak disebut. */
export async function getAttendanceRecorders(db: Database, clubId: string, sessionId: string) {
	const rows = await db
		.select({ name: users.name, at: attendances.recordedAt })
		.from(attendances)
		.innerJoin(trainingSessions, eq(trainingSessions.id, attendances.sessionId))
		.leftJoin(users, eq(users.id, attendances.recordedBy))
		.where(and(eq(trainingSessions.clubId, clubId), eq(attendances.sessionId, sessionId)))
		.orderBy(desc(attendances.recordedAt));
	return {
		names: [...new Set(rows.flatMap((r) => r.name ?? []))],
		lastChange: rows[0]?.at ?? null
	};
}
