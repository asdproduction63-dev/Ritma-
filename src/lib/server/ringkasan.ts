import { and, asc, count, desc, eq, ne, sql } from 'drizzle-orm';
import type {
	ActiveTeam,
	DashboardSummary,
	SessionAttendance,
	TodaySession,
	UnpaidInvoice
} from '../dashboard.ts';
import { athletes, attendances, coaches, invoices, teams, trainingSessions } from './db/schema.ts';
import type { Database } from './db/types.ts';

export async function getTodaySessions(
	db: Database,
	clubId: string,
	today: string
): Promise<TodaySession[]> {
	return db
		.select({
			id: trainingSessions.id,
			title: trainingSessions.title,
			teamName: teams.name,
			coachName: coaches.name,
			location: trainingSessions.location,
			startTime: trainingSessions.startTime,
			endTime: trainingSessions.endTime,
			athleteCount: db.$count(
				athletes,
				and(
					eq(athletes.clubId, clubId),
					eq(athletes.teamId, trainingSessions.teamId),
					eq(athletes.status, 'aktif')
				)
			),
			attendanceRecorded: sql<boolean>`exists (select 1 from ${attendances} where ${attendances.sessionId} = ${trainingSessions.id})`
		})
		.from(trainingSessions)
		.innerJoin(teams, eq(teams.id, trainingSessions.teamId))
		.leftJoin(coaches, eq(coaches.id, trainingSessions.coachId))
		.where(and(eq(trainingSessions.clubId, clubId), eq(trainingSessions.date, today)))
		.orderBy(asc(trainingSessions.startTime), asc(teams.name));
}

/** Kelompok terbesar lebih dulu, anak tanpa kelompok selalu paling akhir. */
export async function getActiveTeams(db: Database, clubId: string): Promise<ActiveTeam[]> {
	const rows = await db
		.select({ id: teams.id, name: teams.name, athleteCount: count() })
		.from(athletes)
		.leftJoin(teams, eq(teams.id, athletes.teamId))
		.where(and(eq(athletes.clubId, clubId), eq(athletes.status, 'aktif')))
		.groupBy(teams.id, teams.name)
		.orderBy(sql`${teams.id} is null`, desc(count()), asc(teams.name));
	return rows.map((row) => ({ ...row, name: row.name ?? 'Belum ada kelompok' }));
}

/** Anak nonaktif tetap disertakan karena tunggakannya masih harus ditagih. */
export async function getUnpaidInvoices(db: Database, clubId: string): Promise<UnpaidInvoice[]> {
	return db
		.select({
			id: invoices.id,
			athleteName: athletes.fullName,
			teamName: teams.name,
			periodMonth: invoices.periodMonth,
			periodYear: invoices.periodYear,
			amount: invoices.amount,
			paidAmount: invoices.paidAmount,
			dueDate: invoices.dueDate
		})
		.from(invoices)
		.innerJoin(athletes, eq(athletes.id, invoices.athleteId))
		.leftJoin(teams, eq(teams.id, athletes.teamId))
		.where(and(eq(invoices.clubId, clubId), ne(invoices.status, 'lunas')))
		.orderBy(asc(invoices.dueDate), asc(athletes.fullName), asc(invoices.id));
}

const RECENT_SESSIONS = 5;

/** Hanya sesi yang absensinya sudah diisi, terbaru lebih dulu. */
export async function getRecentAttendance(
	db: Database,
	clubId: string
): Promise<SessionAttendance[]> {
	return db
		.select({
			sessionId: trainingSessions.id,
			teamName: teams.name,
			date: trainingSessions.date,
			present: sql<number>`(count(*) filter (where ${attendances.status} = 'hadir'))::int`,
			total: count()
		})
		.from(trainingSessions)
		.innerJoin(attendances, eq(attendances.sessionId, trainingSessions.id))
		.innerJoin(teams, eq(teams.id, trainingSessions.teamId))
		.where(eq(trainingSessions.clubId, clubId))
		.groupBy(trainingSessions.id, teams.name)
		.orderBy(desc(trainingSessions.date), desc(trainingSessions.startTime), asc(trainingSessions.id))
		.limit(RECENT_SESSIONS);
}

export async function getDashboardSummary(
	db: Database,
	clubId: string,
	today: string
): Promise<DashboardSummary> {
	const [todaySessions, recentAttendance, unpaidInvoices, activeTeams] = await Promise.all([
		getTodaySessions(db, clubId, today),
		getRecentAttendance(db, clubId),
		getUnpaidInvoices(db, clubId),
		getActiveTeams(db, clubId)
	]);
	return { todaySessions, recentAttendance, unpaidInvoices, activeTeams };
}
