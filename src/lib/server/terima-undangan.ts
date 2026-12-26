import type { Database } from './db/types.ts';
import { acceptAdminInvitation, findAdminInvitation } from './undangan-pengurus.ts';
import { acceptGuardianInvitation, findGuardianInvitation } from './undangan-wali.ts';
import { acceptInvitation, findInvitation } from './undangan.ts';

export const invitationProblems = {
	'tidak-berlaku': 'Undangan ini sudah tidak berlaku.',
	'sudah-pelatih': 'Akun ini sudah terhubung ke pelatih lain di klub yang sama.',
	'sudah-pengurus': 'Akun ini sudah menjadi pengurus klub. Pakai akun lain untuk undangan ini.'
};

/** Semua undangan memakai alamat yang sama. Tokennya acak, jadi hanya cocok di satu tabel. */
export async function findAnyInvitation(db: Database, token: string) {
	const coach = await findInvitation(db, token);
	if (coach) {
		const { coachName: name, coachEmail: email, clubId, clubName } = coach;
		return { role: 'coach' as const, name, email, clubId, clubName, childName: null };
	}
	const guardian = await findGuardianInvitation(db, token);
	if (guardian) return { role: 'parent' as const, ...guardian };
	const admin = await findAdminInvitation(db, token);
	return admin && { role: 'admin' as const, ...admin, email: null, childName: null };
}

export async function acceptAnyInvitation(db: Database, token: string, userId: string) {
	const invitation = await findAnyInvitation(db, token);
	if (!invitation) return { result: 'tidak-berlaku' as const, home: '/' };
	const { accept, home } = {
		coach: { accept: acceptInvitation, home: '/latihan' },
		parent: { accept: acceptGuardianInvitation, home: '/ortu' },
		admin: { accept: acceptAdminInvitation, home: '/' }
	}[invitation.role];
	const { role, clubId, clubName } = invitation;
	return { result: await accept(db, token, userId), home, role, clubId, clubName };
}
