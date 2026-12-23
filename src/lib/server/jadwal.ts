import { and, asc, between, eq, lte, or, sql } from 'drizzle-orm';
import type { CoachOption, ScheduledSession, TeamOption } from '../schedule.ts';
import { validateSession, type SessionErrors, type SessionValues } from '../session-form.ts';
import { athletes, attendances, coaches, teams, trainingSessions } from './db/schema.ts';
import type { Database } from './db/types.ts';

export interface SessionFilter {
	from: string;
	to: string;
	teamId?: string | null;
	/** Batasi ke sesi yang boleh dilihat pelatih ini. */
	coachId?: string;
}

/** Pelatih melihat sesi yang dipimpinnya dan semua sesi kelompok binaannya. */
const visibleTo = (coachId: string | undefined) =>
	coachId ? or(eq(trainingSessions.coachId, coachId), eq(teams.coachId, coachId)) : undefined;

function selectSessions(db: Database) {
	const recorded = db
		.select({
			sessionId: attendances.sessionId,
			total: sql<number>`count(*)::int`.as('total'),
			present: sql<number>`(count(*) filter (where ${attendances.status} = 'hadir'))::int`.as(
				'present'
			)
		})
		.from(attendances)
		.groupBy(attendances.sessionId)
		.as('recorded');
	const roster = db.$count(
		athletes,
		and(
			eq(athletes.clubId, trainingSessions.clubId),
			eq(athletes.teamId, trainingSessions.teamId),
			eq(athletes.status, 'aktif'),
			lte(athletes.joinedAt, trainingSessions.date)
		)
	);
	return db
		.select({
			id: trainingSessions.id,
			title: trainingSessions.title,
			teamId: trainingSessions.teamId,
			teamName: teams.name,
			coachName: coaches.name,
			location: trainingSessions.location,
			note: trainingSessions.note,
			date: trainingSessions.date,
			startTime: trainingSessions.startTime,
			endTime: trainingSessions.endTime,
			// Sesi yang sudah diabsen memakai jumlah anak saat itu, bukan isi kelompok sekarang.
			athleteCount: sql<number>`coalesce(${recorded.total}, ${roster})::int`,
			attendanceRecorded: sql<boolean>`${recorded.total} is not null`,
			presentCount: recorded.present
		})
		.from(trainingSessions)
		.innerJoin(teams, eq(teams.id, trainingSessions.teamId))
		.leftJoin(coaches, eq(coaches.id, trainingSessions.coachId))
		.leftJoin(recorded, eq(recorded.sessionId, trainingSessions.id));
}

/** `from` dan `to` ikut dihitung. */
export async function listSessions(
	db: Database,
	clubId: string,
	{ from, to, teamId, coachId }: SessionFilter
): Promise<ScheduledSession[]> {
	return selectSessions(db)
		.where(
			and(
				eq(trainingSessions.clubId, clubId),
				between(trainingSessions.date, from, to),
				teamId ? eq(trainingSessions.teamId, teamId) : undefined,
				visibleTo(coachId)
			)
		)
		.orderBy(
			asc(trainingSessions.date),
			asc(trainingSessions.startTime),
			asc(teams.name),
			asc(trainingSessions.id)
		);
}

export async function getSession(
	db: Database,
	clubId: string,
	sessionId: string,
	coachId?: string
): Promise<ScheduledSession | undefined> {
	const [session] = await selectSessions(db)
		.where(
			and(
				eq(trainingSessions.clubId, clubId),
				eq(trainingSessions.id, sessionId),
				visibleTo(coachId)
			)
		)
		.limit(1);
	return session;
}

export async function getTeamOptions(db: Database, clubId: string): Promise<TeamOption[]> {
	return db
		// Pelatih pembina yang sudah nonaktif tidak diusulkan untuk jadwal baru.
		.select({ id: teams.id, name: teams.name, coachId: coaches.id })
		.from(teams)
		.leftJoin(coaches, and(eq(coaches.id, teams.coachId), eq(coaches.isActive, true)))
		.where(and(eq(teams.clubId, clubId), eq(teams.isActive, true)))
		.orderBy(asc(teams.name), asc(teams.id));
}

export async function getCoachOptions(db: Database, clubId: string): Promise<CoachOption[]> {
	return db
		.select({ id: coaches.id, name: coaches.name })
		.from(coaches)
		.where(and(eq(coaches.clubId, clubId), eq(coaches.isActive, true)))
		.orderBy(asc(coaches.name), asc(coaches.id));
}

export type CreateSessionResult =
	| { id: string; errors: null }
	| { id: null; errors: SessionErrors };

/** Kelompok dan pelatih harus aktif dan milik klub yang sama. */
export async function createSession(
	db: Database,
	clubId: string,
	userId: string | null,
	values: SessionValues
): Promise<CreateSessionResult> {
	const { data, errors } = validateSession(values);
	if (!data) return { id: null, errors };

	const [teamOptions, coachOptions] = await Promise.all([
		getTeamOptions(db, clubId),
		getCoachOptions(db, clubId)
	]);
	const unknown: SessionErrors = {};
	if (!teamOptions.some((t) => t.id === data.teamId)) unknown.teamId = 'Kelompok tidak ditemukan.';
	if (data.coachId && !coachOptions.some((c) => c.id === data.coachId)) {
		unknown.coachId = 'Pelatih tidak ditemukan.';
	}
	if (Object.keys(unknown).length > 0) return { id: null, errors: unknown };

	const [{ id }] = await db
		.insert(trainingSessions)
		.values({ ...data, clubId, createdBy: userId })
		.returning({ id: trainingSessions.id });
	return { id, errors: null };
}
