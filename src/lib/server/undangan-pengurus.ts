import { and, asc, eq, gt } from 'drizzle-orm';
import type { AdminInput } from '../member-form.ts';
import { isClubAdmin } from './access.ts';
import {
	adminInvitations,
	athleteGuardians,
	athletes,
	clubMembers,
	clubs,
	coaches,
	coachInvitations,
	guardianInvitations,
	users
} from './db/schema.ts';
import type { Database } from './db/types.ts';
import { hashToken, newInvitation } from './undangan.ts';

/** Pengurus dan undangannya, serta pelatih dan wali aktif. `email` null berarti belum punya akun. */
export async function getClubAccess(db: Database, clubId: string) {
	const now = new Date();
	const [admins, invitations, coachRows, guardians] = await Promise.all([
		db
			.select({ userId: users.id, name: users.name, email: users.email })
			.from(clubMembers)
			.innerJoin(users, eq(users.id, clubMembers.userId))
			.where(
				and(
					eq(clubMembers.clubId, clubId),
					eq(clubMembers.role, 'admin'),
					eq(clubMembers.status, 'aktif')
				)
			)
			.orderBy(asc(clubMembers.createdAt), asc(users.id)),
		db
			.select({
				id: adminInvitations.id,
				name: adminInvitations.name,
				expiresAt: adminInvitations.expiresAt
			})
			.from(adminInvitations)
			.where(and(eq(adminInvitations.clubId, clubId), gt(adminInvitations.expiresAt, now)))
			.orderBy(asc(adminInvitations.createdAt), asc(adminInvitations.id)),
		db
			.select({
				id: coaches.id,
				name: coaches.name,
				email: users.email,
				invitedUntil: coachInvitations.expiresAt
			})
			.from(coaches)
			.leftJoin(users, eq(users.id, coaches.userId))
			.leftJoin(
				coachInvitations,
				and(eq(coachInvitations.coachId, coaches.id), gt(coachInvitations.expiresAt, now))
			)
			.where(and(eq(coaches.clubId, clubId), eq(coaches.isActive, true)))
			.orderBy(asc(coaches.name), asc(coaches.id)),
		db
			.select({
				id: athleteGuardians.id,
				name: athleteGuardians.name,
				athleteId: athletes.id,
				childName: athletes.fullName,
				email: users.email,
				invitedUntil: guardianInvitations.expiresAt
			})
			.from(athleteGuardians)
			.innerJoin(athletes, eq(athletes.id, athleteGuardians.athleteId))
			.leftJoin(users, eq(users.id, athleteGuardians.userId))
			.leftJoin(
				guardianInvitations,
				and(
					eq(guardianInvitations.guardianId, athleteGuardians.id),
					gt(guardianInvitations.expiresAt, now)
				)
			)
			.where(and(eq(athletes.clubId, clubId), eq(athletes.status, 'aktif')))
			.orderBy(asc(athletes.fullName), asc(athleteGuardians.id))
	]);
	return { admins, invitations, coaches: coachRows, guardians };
}

/** Mengembalikan token satu kali. */
export async function inviteAdmin(
	db: Database,
	clubId: string,
	{ name }: AdminInput,
	createdBy: string | null
) {
	const { token, values } = newInvitation(createdBy);
	await db.insert(adminInvitations).values({ ...values, clubId, name });
	return token;
}

export async function cancelAdminInvitation(db: Database, clubId: string, id: string) {
	const rows = await db
		.delete(adminInvitations)
		.where(and(eq(adminInvitations.clubId, clubId), eq(adminInvitations.id, id)))
		.returning({ id: adminInvitations.id });
	return rows.length > 0;
}

const selectInvitation = (db: Database, token: string) =>
	db
		.select({
			id: adminInvitations.id,
			name: adminInvitations.name,
			clubId: clubs.id,
			clubName: clubs.name
		})
		.from(adminInvitations)
		.innerJoin(clubs, eq(clubs.id, adminInvitations.clubId))
		.where(
			and(
				eq(adminInvitations.tokenHash, hashToken(token)),
				gt(adminInvitations.expiresAt, new Date())
			)
		);

export async function findAdminInvitation(db: Database, token: string) {
	const [invitation] = await selectInvitation(db, token);
	return invitation;
}

/** Pemilihan klub belum ada, jadi satu akun hanya bisa menjadi pengurus satu klub. */
async function makeAdmin(db: Database, clubId: string, userId: string) {
	const active = and(
		eq(clubMembers.userId, userId),
		eq(clubMembers.role, 'admin'),
		eq(clubMembers.status, 'aktif')
	);
	if ((await db.$count(clubMembers, active)) > 0) return false;
	await db
		.insert(clubMembers)
		.values({ clubId, userId, role: 'admin' })
		.onConflictDoUpdate({
			target: [clubMembers.clubId, clubMembers.userId, clubMembers.role],
			set: { status: 'aktif' }
		});
	return true;
}

export async function acceptAdminInvitation(
	db: Database,
	token: string,
	userId: string
): Promise<'diterima' | 'tidak-berlaku' | 'sudah-pengurus'> {
	return db.transaction(async (tx) => {
		// Dikunci supaya satu tautan tidak bisa dipakai dua akun sekaligus.
		const [invitation] = await selectInvitation(tx, token).for('update');
		if (!invitation) return 'tidak-berlaku';
		if (!(await makeAdmin(tx, invitation.clubId, userId))) return 'sudah-pengurus';
		await tx.delete(adminInvitations).where(eq(adminInvitations.id, invitation.id));
		return 'diterima';
	});
}

/** Menjadikan akun pelatih ini pengurus juga. Peran pelatihnya tetap. False bila tidak bisa. */
export async function promoteCoach(db: Database, clubId: string, coachId: string) {
	return db.transaction(async (tx) => {
		const [coach] = await tx
			.select({ userId: coaches.userId })
			.from(coaches)
			.where(and(eq(coaches.clubId, clubId), eq(coaches.id, coachId), eq(coaches.isActive, true)))
			.for('update');
		return coach?.userId ? makeAdmin(tx, clubId, coach.userId) : false;
	});
}

/** Pengurus tidak bisa mencabut dirinya sendiri, jadi klub selalu punya minimal satu pengurus. */
export async function revokeAdmin(db: Database, clubId: string, userId: string, actorId: string) {
	if (userId === actorId) return false;
	return db.transaction(async (tx) => {
		// Dikunci supaya dua pengurus yang saling mencabut bersamaan tidak sama-sama berhasil.
		await tx.select({ id: clubs.id }).from(clubs).where(eq(clubs.id, clubId)).for('update');
		if (!(await isClubAdmin(tx, actorId, clubId))) return false;
		const revoked = await tx
			.update(clubMembers)
			.set({ status: 'nonaktif' })
			.where(
				and(
					eq(clubMembers.clubId, clubId),
					eq(clubMembers.userId, userId),
					eq(clubMembers.role, 'admin'),
					eq(clubMembers.status, 'aktif')
				)
			)
			.returning({ id: clubMembers.id });
		return revoked.length > 0;
	});
}
