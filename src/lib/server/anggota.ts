import { and, asc, eq, inArray, ne, sql } from 'drizzle-orm';
import type { Errors } from '../account-form.ts';
import type { AthleteInput, CoachInput, GuardianInput, TeamInput } from '../member-form.ts';
import { athleteGuardians, athletes, coaches, teams } from './db/schema.ts';
import type { Database } from './db/types.ts';

type Saved = { id: string; errors: null } | { id: null; errors: Errors };
const refused = (errors: Errors): Saved => ({ id: null, errors });
const missing = refused({});

const compare = new Intl.Collator('id', { numeric: true }).compare;
const isActive = ({ status }: { status: string }) => status === 'aktif';

export async function getSetup(db: Database, clubId: string) {
	const [coachCount, teamCount, athleteCount] = await Promise.all([
		db.$count(coaches, eq(coaches.clubId, clubId)),
		db.$count(teams, eq(teams.clubId, clubId)),
		db.$count(athletes, eq(athletes.clubId, clubId))
	]);
	return { coaches: coachCount, teams: teamCount, athletes: athleteCount };
}

export async function listCoaches(db: Database, clubId: string) {
	const [rows, led] = await Promise.all([
		db.select().from(coaches).where(eq(coaches.clubId, clubId)),
		db
			.select({ coachId: teams.coachId, name: teams.name })
			.from(teams)
			.where(and(eq(teams.clubId, clubId), eq(teams.isActive, true)))
	]);
	return rows
		.map(({ id, name, phone, specialty, isActive }) => ({
			id,
			name,
			phone,
			specialty,
			isActive,
			teamNames: led
				.filter((t) => t.coachId === id)
				.map((t) => t.name)
				.sort(compare)
		}))
		.sort((a, b) => compare(a.name, b.name));
}

export async function getCoach(db: Database, clubId: string, id: string) {
	const [coach] = await db
		.select()
		.from(coaches)
		.where(and(eq(coaches.clubId, clubId), eq(coaches.id, id)));
	return coach;
}

/** Untuk API. Id akun tidak ikut dikirim. */
export async function getCoachDetail(db: Database, clubId: string, id: string) {
	const coach = await getCoach(db, clubId, id);
	if (!coach) return undefined;
	const { name, phone, email, specialty, isActive, userId } = coach;
	return { id, name, phone, email, specialty, isActive, hasAccount: userId !== null };
}

/** `id` null berarti menambah. Hasil tanpa id dan tanpa pesan berarti datanya tidak ditemukan. */
export async function saveCoach(
	db: Database,
	clubId: string,
	id: string | null,
	{ status, ...input }: CoachInput
): Promise<Saved> {
	const values = { ...input, isActive: status === 'aktif' };
	const [row] = id
		? await db
				.update(coaches)
				.set(values)
				.where(and(eq(coaches.clubId, clubId), eq(coaches.id, id)))
				.returning({ id: coaches.id })
		: await db.insert(coaches).values({ ...values, clubId }).returning({ id: coaches.id });
	return row ? { id: row.id, errors: null } : missing;
}

export async function listTeams(db: Database, clubId: string) {
	const rows = await db
		.select({
			id: teams.id,
			name: teams.name,
			ageGroup: teams.ageGroup,
			isActive: teams.isActive,
			coachName: coaches.name,
			athleteCount: db.$count(
				athletes,
				and(eq(athletes.teamId, teams.id), eq(athletes.status, 'aktif'))
			)
		})
		.from(teams)
		.leftJoin(coaches, eq(coaches.id, teams.coachId))
		.where(eq(teams.clubId, clubId));
	return rows.sort((a, b) => compare(a.name, b.name));
}

export async function getTeam(db: Database, clubId: string, id: string) {
	const [team] = await db
		.select()
		.from(teams)
		.where(and(eq(teams.clubId, clubId), eq(teams.id, id)));
	return team;
}

/** Yang aktif, ditambah pilihan yang sedang terpakai walau sudah nonaktif. */
export async function coachChoices(db: Database, clubId: string, current: string | null) {
	const rows = await listCoaches(db, clubId);
	return rows
		.filter((c) => c.isActive || c.id === current)
		.map((c) => ({ id: c.id, name: c.isActive ? c.name : `${c.name} (nonaktif)` }));
}

export async function teamChoices(db: Database, clubId: string, current: string | null) {
	const rows = await listTeams(db, clubId);
	return rows
		.filter((t) => t.isActive || t.id === current)
		.map((t) => ({ id: t.id, name: t.isActive ? t.name : `${t.name} (nonaktif)` }));
}

export async function saveTeam(
	db: Database,
	clubId: string,
	id: string | null,
	{ status, ...input }: TeamInput,
	members: { added: string[]; removed: string[] }
): Promise<Saved> {
	const current = id ? await getTeam(db, clubId, id) : undefined;
	if (id && !current) return missing;
	const errors: Errors = {};
	if (input.coachId) {
		const choices = await coachChoices(db, clubId, current?.coachId ?? null);
		if (!choices.some((c) => c.id === input.coachId)) errors.coachId = 'Pelatih tidak ditemukan.';
	}
	const sameName = await db.$count(
		teams,
		and(
			eq(teams.clubId, clubId),
			sql`lower(${teams.name}) = lower(${input.name})`,
			id ? ne(teams.id, id) : undefined
		)
	);
	if (sameName > 0) errors.name = 'Sudah ada kelompok dengan nama ini.';
	if (Object.keys(errors).length > 0) return refused(errors);

	const values = { ...input, isActive: status === 'aktif' };
	return db.transaction(async (tx) => {
		const [team] = id
			? await tx
					.update(teams)
					.set(values)
					.where(and(eq(teams.clubId, clubId), eq(teams.id, id)))
					.returning({ id: teams.id })
			: await tx.insert(teams).values({ ...values, clubId }).returning({ id: teams.id });
		if (members.added.length > 0) {
			await tx
				.update(athletes)
				.set({ teamId: team.id })
				.where(and(eq(athletes.clubId, clubId), inArray(athletes.id, members.added)));
		}
		if (members.removed.length > 0) {
			// Anak yang baru saja dipindah pengurus lain tidak ikut dikeluarkan.
			await tx
				.update(athletes)
				.set({ teamId: null })
				.where(
					and(
						eq(athletes.clubId, clubId),
						eq(athletes.teamId, team.id),
						inArray(athletes.id, members.removed)
					)
				);
		}
		return { id: team.id, errors: null };
	});
}

export async function listAthletes(db: Database, clubId: string) {
	const [rows, guardians] = await Promise.all([
		db
			.select({
				id: athletes.id,
				name: athletes.fullName,
				birthDate: athletes.birthDate,
				status: athletes.status,
				currentLevel: athletes.currentLevel,
				teamId: athletes.teamId,
				teamName: teams.name
			})
			.from(athletes)
			.leftJoin(teams, eq(teams.id, athletes.teamId))
			.where(eq(athletes.clubId, clubId)),
		db
			.select({
				athleteId: athleteGuardians.athleteId,
				name: athleteGuardians.name,
				phone: athleteGuardians.phone
			})
			.from(athleteGuardians)
			.innerJoin(athletes, eq(athletes.id, athleteGuardians.athleteId))
			.where(eq(athletes.clubId, clubId))
			.orderBy(asc(athleteGuardians.createdAt), asc(athleteGuardians.id))
	]);
	const first = new Map<string, { name: string; phone: string | null }>();
	for (const { athleteId, name, phone } of guardians) {
		if (!first.has(athleteId)) first.set(athleteId, { name, phone });
	}
	return rows
		.map((row) => ({ ...row, guardian: first.get(row.id) ?? null }))
		.sort((a, b) => compare(a.name, b.name));
}
export type AthleteRow = Awaited<ReturnType<typeof listAthletes>>[number];

/** Anak aktif untuk dipilih menjadi anggota kelompok. */
export const listMemberChoices = async (db: Database, clubId: string) =>
	(await listAthletes(db, clubId))
		.filter(isActive)
		.map(({ id, name, teamId, teamName }) => ({ id, name, teamId, teamName }));

/** Untuk API. Anggota nonaktif tidak ditampilkan, sama seperti di halaman kelompok. */
export async function getTeamDetail(db: Database, clubId: string, id: string) {
	const team = await getTeam(db, clubId, id);
	if (!team) return undefined;
	const { name, ageGroup, levelName, coachId, isActive } = team;
	const members = (await listMemberChoices(db, clubId))
		.filter((a) => a.teamId === id)
		.map((a) => ({ id: a.id, name: a.name }));
	return { id, name, ageGroup, levelName, coachId, isActive, members };
}

/** Selisih anggota dari daftar id. Tanpa daftar, tidak ada yang berubah. Null berarti daftarnya tidak sah. */
export async function memberChanges(
	db: Database,
	clubId: string,
	memberIds: unknown,
	before: string[]
) {
	if (memberIds === undefined) return { added: [], removed: [] };
	if (!Array.isArray(memberIds)) return null;
	const allowed = new Set((await listMemberChoices(db, clubId)).map((a) => a.id));
	if (!memberIds.every((id) => allowed.has(id))) return null;
	const wanted = new Set<string>(memberIds);
	return {
		added: [...wanted].filter((id) => !before.includes(id)),
		removed: before.filter((id) => !wanted.has(id))
	};
}

export async function getAthlete(db: Database, clubId: string, id: string) {
	const [athlete] = await db
		.select()
		.from(athletes)
		.where(and(eq(athletes.clubId, clubId), eq(athletes.id, id)));
	if (!athlete) return undefined;
	const guardians = await db
		.select()
		.from(athleteGuardians)
		.where(eq(athleteGuardians.athleteId, id))
		.orderBy(asc(athleteGuardians.createdAt), asc(athleteGuardians.id));
	return { ...athlete, guardians };
}

/** Untuk API. Id akun wali tidak ikut dikirim. */
export async function getAthleteDetail(db: Database, clubId: string, id: string) {
	const athlete = await getAthlete(db, clubId, id);
	if (!athlete) return undefined;
	const { fullName, birthDate, gender, joinedAt, teamId, currentLevel, status } = athlete;
	const guardians = athlete.guardians.map((g) => ({
		id: g.id,
		name: g.name,
		relation: g.relation,
		phone: g.phone,
		email: g.email,
		hasAccount: g.userId !== null
	}));
	return { id, fullName, birthDate, gender, joinedAt, teamId, currentLevel, status, guardians };
}

export async function saveAthlete(
	db: Database,
	clubId: string,
	id: string | null,
	input: AthleteInput,
	guardians: { save: GuardianInput[]; remove: string[] }
): Promise<Saved> {
	const current = id ? await getAthlete(db, clubId, id) : undefined;
	if (id && !current) return missing;
	const errors: Errors = {};
	if (input.teamId) {
		const choices = await teamChoices(db, clubId, current?.teamId ?? null);
		if (!choices.some((t) => t.id === input.teamId)) errors.teamId = 'Kelompok tidak ditemukan.';
	}
	const same = await db.$count(
		athletes,
		and(
			eq(athletes.clubId, clubId),
			eq(athletes.birthDate, input.birthDate),
			sql`lower(${athletes.fullName}) = lower(${input.fullName})`,
			id ? ne(athletes.id, id) : undefined
		)
	);
	if (same > 0) errors.fullName = 'Anak dengan nama dan tanggal lahir ini sudah terdaftar.';
	if (Object.keys(errors).length > 0) return refused(errors);

	return db.transaction(async (tx) => {
		const [athlete] = id
			? await tx
					.update(athletes)
					.set(input)
					.where(and(eq(athletes.clubId, clubId), eq(athletes.id, id)))
					.returning({ id: athletes.id })
			: await tx.insert(athletes).values({ ...input, clubId }).returning({ id: athletes.id });
		// Id wali selalu dicocokkan dengan anak ini, supaya wali anak lain tidak bisa diubah.
		const own = (guardianId: string) =>
			and(eq(athleteGuardians.athleteId, athlete.id), eq(athleteGuardians.id, guardianId));
		for (const guardianId of guardians.remove) {
			await tx.delete(athleteGuardians).where(own(guardianId));
		}
		const now = Date.now();
		for (const [i, { id: guardianId, ...values }] of guardians.save.entries()) {
			if (guardianId) await tx.update(athleteGuardians).set(values).where(own(guardianId));
			else {
				// Waktu dibedakan supaya urutannya sama dengan urutan di formulir.
				const createdAt = new Date(now + i);
				await tx.insert(athleteGuardians).values({ ...values, athleteId: athlete.id, createdAt });
			}
		}
		return { id: athlete.id, errors: null };
	});
}
