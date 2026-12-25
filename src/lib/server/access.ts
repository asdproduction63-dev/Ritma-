import { and, asc, eq } from 'drizzle-orm';
import { athleteGuardians, athletes, clubMembers, clubs, coaches, teams } from './db/schema.ts';
import type { Database } from './db/types.ts';

export async function isClubAdmin(db: Database, userId: string, clubId: string) {
	const [member] = await db
		.select({ id: clubMembers.id })
		.from(clubMembers)
		.where(
			and(
				eq(clubMembers.clubId, clubId),
				eq(clubMembers.userId, userId),
				eq(clubMembers.role, 'admin'),
				eq(clubMembers.status, 'aktif')
			)
		)
		.limit(1);
	return member !== undefined;
}

export const hasMembership = async (db: Database, userId: string) =>
	(await db.$count(clubMembers, eq(clubMembers.userId, userId))) > 0;

/** Data pelatih milik pengguna. Pelatih nonaktif langsung kehilangan akses. */
export async function findCoach(db: Database, userId: string) {
	const [coach] = await db
		.select({ id: coaches.id, name: coaches.name, clubId: clubs.id, clubName: clubs.name })
		.from(coaches)
		.innerJoin(clubs, eq(clubs.id, coaches.clubId))
		.innerJoin(
			clubMembers,
			and(
				eq(clubMembers.clubId, coaches.clubId),
				eq(clubMembers.userId, coaches.userId),
				eq(clubMembers.role, 'coach'),
				eq(clubMembers.status, 'aktif')
			)
		)
		.where(and(eq(coaches.userId, userId), eq(coaches.isActive, true)))
		.orderBy(asc(clubMembers.createdAt), asc(coaches.id))
		.limit(1);
	return coach;
}

/** Anak yang tertaut ke akun orang tua ini, bisa dari beberapa klub. */
export async function findChildren(db: Database, userId: string) {
	const rows = await db
		.select({
			id: athletes.id,
			name: athletes.fullName,
			teamName: teams.name,
			clubId: clubs.id,
			clubName: clubs.name
		})
		.from(athleteGuardians)
		.innerJoin(athletes, eq(athletes.id, athleteGuardians.athleteId))
		.innerJoin(clubs, eq(clubs.id, athletes.clubId))
		.innerJoin(
			clubMembers,
			and(
				eq(clubMembers.clubId, athletes.clubId),
				eq(clubMembers.userId, athleteGuardians.userId),
				eq(clubMembers.role, 'parent'),
				eq(clubMembers.status, 'aktif')
			)
		)
		.leftJoin(teams, eq(teams.id, athletes.teamId))
		.where(eq(athleteGuardians.userId, userId))
		.orderBy(asc(athletes.fullName), asc(athletes.id));
	// Satu akun bisa tercatat dua kali sebagai wali anak yang sama.
	return rows.filter((row, i) => rows.findIndex((r) => r.id === row.id) === i);
}
export type Child = Awaited<ReturnType<typeof findChildren>>[number];

/** Klub pertama yang dikelola pengguna. Pemilihan klub untuk pengurus banyak klub belum ada. */
export async function findAdminClub(db: Database, userId: string) {
	const [club] = await db
		.select({ id: clubs.id, name: clubs.name })
		.from(clubMembers)
		.innerJoin(clubs, eq(clubs.id, clubMembers.clubId))
		.where(
			and(
				eq(clubMembers.userId, userId),
				eq(clubMembers.role, 'admin'),
				eq(clubMembers.status, 'aktif')
			)
		)
		.orderBy(asc(clubMembers.createdAt), asc(clubs.id))
		.limit(1);
	return club;
}

/**
 * Klub anak ini bila pengguna boleh membaca rapornya: pengurus klub, pelatih yang sekarang
 * membina kelompoknya, atau orang tua yang tertaut. Undefined untuk semua yang lain.
 */
export async function findReportClub(db: Database, userId: string, athleteId: string) {
	const [athlete] = await db
		.select({
			clubId: athletes.clubId,
			status: athletes.status,
			coachId: teams.coachId,
			teamActive: teams.isActive
		})
		.from(athletes)
		.leftJoin(teams, eq(teams.id, athletes.teamId))
		.where(eq(athletes.id, athleteId));
	if (!athlete) return undefined;
	const { clubId, status, coachId, teamActive } = athlete;
	if (await isClubAdmin(db, userId, clubId)) return clubId;
	if (coachId && teamActive && status === 'aktif') {
		if ((await findCoach(db, userId))?.id === coachId) return clubId;
	}
	const children = await findChildren(db, userId);
	return children.some((c) => c.id === athleteId) ? clubId : undefined;
}
