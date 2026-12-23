import type { z } from 'zod';
import type { clubSchema } from '../account-form.ts';
import { hasMembership } from './access.ts';
import { clubMembers, clubs, users } from './db/schema.ts';
import type { Database } from './db/types.ts';
import { eq } from 'drizzle-orm';

/** Membuat klub pertama milik pengguna. Bila akunnya sudah terhubung ke klub, tidak membuat apa pun. */
export async function createFirstClub(
	db: Database,
	userId: string,
	data: z.output<typeof clubSchema>
) {
	await db.transaction(async (tx) => {
		// Dikunci supaya menekan tombol dua kali tidak membuat dua klub.
		await tx.select({ id: users.id }).from(users).where(eq(users.id, userId)).for('update');
		if (await hasMembership(tx, userId)) return;
		const [club] = await tx.insert(clubs).values(data).returning({ id: clubs.id });
		await tx.insert(clubMembers).values({ clubId: club.id, userId, role: 'admin' });
	});
}
