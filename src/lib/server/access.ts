import { and, asc, eq } from 'drizzle-orm';
import { clubMembers, clubs, coaches } from './db/schema.ts';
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
