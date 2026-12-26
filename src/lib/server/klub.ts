import type { z } from 'zod';
import type { clubSchema } from '../account-form.ts';
import { hasMembership } from './access.ts';
import { clubMembers, clubs, users } from './db/schema.ts';
import type { Database } from './db/types.ts';
import { and, asc, eq } from 'drizzle-orm';

/** Membuat klub pertama milik pengguna. Null bila akunnya sudah terhubung ke klub. */
export async function createFirstClub(
	db: Database,
	userId: string,
	data: z.output<typeof clubSchema>
) {
	return db.transaction(async (tx) => {
		// Dikunci supaya menekan tombol dua kali tidak membuat dua klub.
		await tx.select({ id: users.id }).from(users).where(eq(users.id, userId)).for('update');
		if (await hasMembership(tx, userId)) return null;
		const [club] = await tx.insert(clubs).values(data).returning({ id: clubs.id });
		await tx.insert(clubMembers).values({ clubId: club.id, userId, role: 'admin' });
		return club.id;
	});
}

export async function getClubProfile(db: Database, clubId: string) {
	const [club] = await db
		.select({
			name: clubs.name,
			sportType: clubs.sportType,
			city: clubs.city,
			address: clubs.address,
			description: clubs.description
		})
		.from(clubs)
		.where(eq(clubs.id, clubId));
	return club;
}

export async function updateClub(
	db: Database,
	clubId: string,
	data: z.output<typeof clubSchema>
) {
	await db.update(clubs).set(data).where(eq(clubs.id, clubId));
}

export async function listUserClubs(db: Database, userId: string) {
	const rows = await db
		.select({ id: clubs.id, name: clubs.name, role: clubMembers.role })
		.from(clubMembers)
		.innerJoin(clubs, eq(clubs.id, clubMembers.clubId))
		.where(and(eq(clubMembers.userId, userId), eq(clubMembers.status, 'aktif')))
		.orderBy(asc(clubMembers.createdAt), asc(clubMembers.role));
	return [...new Set(rows.map((r) => r.id))].map((id) => {
		const own = rows.filter((r) => r.id === id);
		return { id, name: own[0].name, roles: own.map((r) => r.role) };
	});
}
