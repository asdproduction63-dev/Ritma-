import { randomBytes } from 'node:crypto';
import { hashPassword } from 'better-auth/crypto';
import { and, eq, gt, like, ne } from 'drizzle-orm';
import { authAccounts, authSessions, authVerifications, clubMembers } from './db/schema.ts';
import type { Database } from './db/types.ts';
import { hashToken } from './undangan.ts';

export const RESET_HOURS = 24;
const PREFIX = 'sandi-ritma:';

const resetsOf = (userId: string) =>
	and(eq(authVerifications.value, userId), like(authVerifications.identifier, `${PREFIX}%`));

/**
 * Mengembalikan token satu kali, atau null bila tidak boleh. Akun yang juga terdaftar di klub lain
 * ditolak, supaya pengurus satu klub tidak bisa masuk ke data klub lain lewat akun itu.
 */
export async function createPasswordReset(db: Database, clubId: string, userId: string) {
	const mine = and(eq(clubMembers.userId, userId), eq(clubMembers.clubId, clubId));
	if ((await db.$count(clubMembers, and(mine, eq(clubMembers.status, 'aktif')))) === 0) return null;
	const elsewhere = and(eq(clubMembers.userId, userId), ne(clubMembers.clubId, clubId));
	if ((await db.$count(clubMembers, elsewhere)) > 0) return null;

	const token = randomBytes(32).toString('base64url');
	await db.transaction(async (tx) => {
		await tx.delete(authVerifications).where(resetsOf(userId));
		await tx.insert(authVerifications).values({
			identifier: PREFIX + hashToken(token),
			value: userId,
			expiresAt: new Date(Date.now() + RESET_HOURS * 3_600_000)
		});
	});
	return token;
}

const selectReset = (db: Database, token: string) =>
	db
		.select({ userId: authVerifications.value })
		.from(authVerifications)
		.where(
			and(
				eq(authVerifications.identifier, PREFIX + hashToken(token)),
				gt(authVerifications.expiresAt, new Date())
			)
		);

/** Diperiksa lagi saat dipakai, karena akunnya bisa bergabung ke klub lain setelah tautan dibuat. */
async function findUser(db: Database, reset: { userId: string } | undefined) {
	if (!reset) return null;
	const clubs = await db
		.selectDistinct({ id: clubMembers.clubId })
		.from(clubMembers)
		.where(eq(clubMembers.userId, reset.userId));
	return clubs.length === 1 ? reset.userId : null;
}

export async function isResetValid(db: Database, token: string) {
	const [reset] = await selectReset(db, token);
	return (await findUser(db, reset)) !== null;
}

/** Mengganti kata sandi dan mengeluarkan akun itu dari semua perangkat. False bila tautannya tidak berlaku. */
export async function resetPassword(db: Database, token: string, password: string) {
	const hash = await hashPassword(password);
	return db.transaction(async (tx) => {
		// Dikunci supaya satu tautan hanya bisa dipakai sekali.
		const [reset] = await selectReset(tx, token).for('update');
		const userId = await findUser(tx, reset);
		if (!userId) return false;
		await tx
			.update(authAccounts)
			.set({ password: hash, updatedAt: new Date() })
			.where(and(eq(authAccounts.userId, userId), eq(authAccounts.providerId, 'credential')));
		await tx.delete(authSessions).where(eq(authSessions.userId, userId));
		await tx.delete(authVerifications).where(resetsOf(userId));
		return true;
	});
}
