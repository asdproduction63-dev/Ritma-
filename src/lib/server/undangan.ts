import { createHash, randomBytes } from 'node:crypto';
import { and, eq, gt, isNull, ne } from 'drizzle-orm';
import { clubMembers, clubs, coaches, coachInvitations, users } from './db/schema.ts';
import type { Database } from './db/types.ts';

export const INVITATION_DAYS = 7;
export const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');

/** `token` hanya untuk tautan, sedangkan `values` untuk disimpan. */
export function newInvitation(createdBy: string | null) {
	const token = randomBytes(32).toString('base64url');
	const values = {
		tokenHash: hashToken(token),
		expiresAt: new Date(Date.now() + INVITATION_DAYS * 86_400_000),
		createdBy,
		createdAt: new Date()
	};
	return { token, values };
}

const ownCoach = (clubId: string, coachId: string) =>
	and(eq(coaches.clubId, clubId), eq(coaches.id, coachId));

export async function getCoachAccount(db: Database, clubId: string, coachId: string) {
	const [row] = await db
		.select({
			name: coaches.name,
			phone: coaches.phone,
			isActive: coaches.isActive,
			email: users.email,
			invitedUntil: coachInvitations.expiresAt
		})
		.from(coaches)
		.leftJoin(users, eq(users.id, coaches.userId))
		.leftJoin(
			coachInvitations,
			and(eq(coachInvitations.coachId, coaches.id), gt(coachInvitations.expiresAt, new Date()))
		)
		.where(ownCoach(clubId, coachId));
	return row;
}

/** Mengembalikan token satu kali, atau null bila pelatihnya tidak ada, nonaktif, atau sudah punya akun. */
export async function inviteCoach(
	db: Database,
	clubId: string,
	coachId: string,
	createdBy: string | null
) {
	const [coach] = await db
		.select({ id: coaches.id })
		.from(coaches)
		.where(and(ownCoach(clubId, coachId), eq(coaches.isActive, true), isNull(coaches.userId)));
	if (!coach) return null;
	const { token, values } = newInvitation(createdBy);
	await db
		.insert(coachInvitations)
		.values({ ...values, coachId })
		.onConflictDoUpdate({ target: coachInvitations.coachId, set: values });
	return token;
}

const selectInvitation = (db: Database, token: string) =>
	db
		.select({
			id: coachInvitations.id,
			coachId: coaches.id,
			coachName: coaches.name,
			coachEmail: coaches.email,
			clubId: clubs.id,
			clubName: clubs.name
		})
		.from(coachInvitations)
		.innerJoin(coaches, eq(coaches.id, coachInvitations.coachId))
		.innerJoin(clubs, eq(clubs.id, coaches.clubId))
		.where(
			and(
				eq(coachInvitations.tokenHash, hashToken(token)),
				gt(coachInvitations.expiresAt, new Date()),
				eq(coaches.isActive, true),
				isNull(coaches.userId)
			)
		);

export async function findInvitation(db: Database, token: string) {
	const [invitation] = await selectInvitation(db, token);
	return invitation;
}

export type AcceptResult = 'diterima' | 'tidak-berlaku' | 'sudah-pelatih';

export async function acceptInvitation(
	db: Database,
	token: string,
	userId: string
): Promise<AcceptResult> {
	return db.transaction(async (tx) => {
		// Dikunci supaya satu tautan tidak bisa dipakai dua akun sekaligus.
		const [invitation] = await selectInvitation(tx, token).for('update');
		if (!invitation) return 'tidak-berlaku';
		const { clubId, coachId } = invitation;
		const linked = await tx.$count(
			coaches,
			and(eq(coaches.clubId, clubId), eq(coaches.userId, userId), ne(coaches.id, coachId))
		);
		if (linked > 0) return 'sudah-pelatih';

		await tx.update(coaches).set({ userId }).where(eq(coaches.id, coachId));
		await tx
			.insert(clubMembers)
			.values({ clubId, userId, role: 'coach' })
			.onConflictDoUpdate({
				target: [clubMembers.clubId, clubMembers.userId, clubMembers.role],
				set: { status: 'aktif' }
			});
		await tx.delete(coachInvitations).where(eq(coachInvitations.id, invitation.id));
		return 'diterima';
	});
}

/** Data pelatih dan riwayat absensinya tetap ada, hanya akunnya yang dilepas. False bila tidak ada akunnya. */
export async function revokeCoach(db: Database, clubId: string, coachId: string) {
	return db.transaction(async (tx) => {
		const [coach] = await tx
			.select({ userId: coaches.userId })
			.from(coaches)
			.where(ownCoach(clubId, coachId))
			.for('update');
		if (!coach?.userId) return false;
		await tx.update(coaches).set({ userId: null }).where(ownCoach(clubId, coachId));
		await tx
			.update(clubMembers)
			.set({ status: 'nonaktif' })
			.where(
				and(
					eq(clubMembers.clubId, clubId),
					eq(clubMembers.userId, coach.userId),
					eq(clubMembers.role, 'coach')
				)
			);
		return true;
	});
}
