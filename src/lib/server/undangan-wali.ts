import { and, asc, eq, gt, isNull } from 'drizzle-orm';
import { athleteGuardians, athletes, clubMembers, clubs, guardianInvitations, users } from './db/schema.ts';
import type { Database } from './db/types.ts';
import { hashToken, newInvitation } from './undangan.ts';

const ownAthlete = (clubId: string, athleteId: string) =>
	and(eq(athletes.clubId, clubId), eq(athletes.id, athleteId));

/** Wali seorang anak beserta akun atau undangannya. Undefined bila anaknya tidak ada di klub ini. */
export async function getGuardianAccounts(db: Database, clubId: string, athleteId: string) {
	const [athlete] = await db
		.select({ name: athletes.fullName })
		.from(athletes)
		.where(ownAthlete(clubId, athleteId));
	if (!athlete) return undefined;
	const guardians = await db
		.select({
			id: athleteGuardians.id,
			name: athleteGuardians.name,
			relation: athleteGuardians.relation,
			phone: athleteGuardians.phone,
			email: users.email,
			invitedUntil: guardianInvitations.expiresAt
		})
		.from(athleteGuardians)
		.leftJoin(users, eq(users.id, athleteGuardians.userId))
		.leftJoin(
			guardianInvitations,
			and(
				eq(guardianInvitations.guardianId, athleteGuardians.id),
				gt(guardianInvitations.expiresAt, new Date())
			)
		)
		.where(eq(athleteGuardians.athleteId, athleteId))
		.orderBy(asc(athleteGuardians.createdAt), asc(athleteGuardians.id));
	return { athleteName: athlete.name, guardians };
}

const selectGuardian = (db: Database, clubId: string, athleteId: string, guardianId: string) =>
	db
		.select({ id: athleteGuardians.id, userId: athleteGuardians.userId })
		.from(athleteGuardians)
		.innerJoin(athletes, eq(athletes.id, athleteGuardians.athleteId))
		.where(and(ownAthlete(clubId, athleteId), eq(athleteGuardians.id, guardianId)));

/** Mengembalikan token satu kali, atau null bila walinya bukan milik anak ini atau sudah punya akun. */
export async function inviteGuardian(
	db: Database,
	clubId: string,
	athleteId: string,
	guardianId: string,
	createdBy: string | null
) {
	const [guardian] = await selectGuardian(db, clubId, athleteId, guardianId);
	if (!guardian || guardian.userId) return null;
	const { token, values } = newInvitation(createdBy);
	await db
		.insert(guardianInvitations)
		.values({ ...values, guardianId })
		.onConflictDoUpdate({ target: guardianInvitations.guardianId, set: values });
	return token;
}

const selectInvitation = (db: Database, token: string) =>
	db
		.select({
			id: guardianInvitations.id,
			guardianId: athleteGuardians.id,
			name: athleteGuardians.name,
			email: athleteGuardians.email,
			childName: athletes.fullName,
			clubId: clubs.id,
			clubName: clubs.name
		})
		.from(guardianInvitations)
		.innerJoin(athleteGuardians, eq(athleteGuardians.id, guardianInvitations.guardianId))
		.innerJoin(athletes, eq(athletes.id, athleteGuardians.athleteId))
		.innerJoin(clubs, eq(clubs.id, athletes.clubId))
		.where(
			and(
				eq(guardianInvitations.tokenHash, hashToken(token)),
				gt(guardianInvitations.expiresAt, new Date()),
				isNull(athleteGuardians.userId)
			)
		);

export async function findGuardianInvitation(db: Database, token: string) {
	const [invitation] = await selectInvitation(db, token);
	return invitation;
}

/** Satu akun boleh menjadi wali beberapa anak, jadi akun yang sudah tertaut tetap diterima. */
export async function acceptGuardianInvitation(
	db: Database,
	token: string,
	userId: string
): Promise<'diterima' | 'tidak-berlaku'> {
	return db.transaction(async (tx) => {
		// Dikunci supaya satu tautan tidak bisa dipakai dua akun sekaligus.
		const [invitation] = await selectInvitation(tx, token).for('update');
		if (!invitation) return 'tidak-berlaku';
		const { clubId, guardianId } = invitation;
		await tx.update(athleteGuardians).set({ userId }).where(eq(athleteGuardians.id, guardianId));
		await tx
			.insert(clubMembers)
			.values({ clubId, userId, role: 'parent' })
			.onConflictDoUpdate({
				target: [clubMembers.clubId, clubMembers.userId, clubMembers.role],
				set: { status: 'aktif' }
			});
		await tx.delete(guardianInvitations).where(eq(guardianInvitations.id, invitation.id));
		return 'diterima';
	});
}

/** Melepas akun dari anak ini saja. Anak lain yang tertaut ke akun yang sama tetap terlihat. False bila tidak ada akunnya. */
export async function revokeGuardian(
	db: Database,
	clubId: string,
	athleteId: string,
	guardianId: string
) {
	return db.transaction(async (tx) => {
		const [guardian] = await selectGuardian(tx, clubId, athleteId, guardianId).for('update');
		if (!guardian?.userId) return false;
		const { userId } = guardian;
		await tx
			.update(athleteGuardians)
			.set({ userId: null })
			.where(eq(athleteGuardians.id, guardianId));
		const [other] = await tx
			.select({ id: athleteGuardians.id })
			.from(athleteGuardians)
			.innerJoin(athletes, eq(athletes.id, athleteGuardians.athleteId))
			.where(and(eq(athletes.clubId, clubId), eq(athleteGuardians.userId, userId)))
			.limit(1);
		if (other) return true;
		await tx
			.update(clubMembers)
			.set({ status: 'nonaktif' })
			.where(
				and(
					eq(clubMembers.clubId, clubId),
					eq(clubMembers.userId, userId),
					eq(clubMembers.role, 'parent')
				)
			);
		return true;
	});
}
