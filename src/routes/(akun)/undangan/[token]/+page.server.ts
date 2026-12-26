import { fail, redirect } from '@sveltejs/kit';
import { readForm, signUpSchema } from '#lib/account-form.ts';
import { isClubAdmin } from '#lib/server/access.ts';
import { getDb } from '#lib/server/db/index.ts';
import { readUser, signUp } from '#lib/server/login.ts';
import type { Database } from '#lib/server/db/types.ts';
import { acceptGuardianInvitation, findGuardianInvitation } from '#lib/server/undangan-wali.ts';
import { acceptAdminInvitation, findAdminInvitation } from '#lib/server/undangan-pengurus.ts';
import { acceptInvitation, findInvitation } from '#lib/server/undangan.ts';
import type { Actions, PageServerLoad } from './$types';

const problems = {
	'tidak-berlaku': 'Undangan ini sudah tidak berlaku.',
	'sudah-pelatih': 'Akun ini sudah terhubung ke pelatih lain di klub yang sama.',
	'sudah-pengurus': 'Akun ini sudah menjadi pengurus klub. Pakai akun lain untuk undangan ini.'
};

/** Semua undangan memakai alamat yang sama. Tokennya acak, jadi hanya cocok di satu tabel. */
async function findAny(db: Database, token: string) {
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

async function acceptAny(db: Database, token: string, userId: string) {
	const invitation = await findAny(db, token);
	if (!invitation) return { result: 'tidak-berlaku' as const, home: '/' };
	const { accept, home } = {
		coach: { accept: acceptInvitation, home: '/latihan' },
		parent: { accept: acceptGuardianInvitation, home: '/ortu' },
		admin: { accept: acceptAdminInvitation, home: '/' }
	}[invitation.role];
	return { result: await accept(db, token, userId), home };
}

export const load: PageServerLoad = async (event) => {
	// Tautan ini berfungsi seperti kunci, jadi tidak disimpan dan tidak diteruskan ke situs lain.
	event.setHeaders({ 'cache-control': 'no-store', 'referrer-policy': 'same-origin' });
	const db = await getDb();
	const invitation = await findAny(db, event.params.token);
	if (!invitation) return { invitation: null, user: null, isAdmin: false, signInHref: '/masuk' };
	const user = event.locals.userId ? await readUser(event) : null;
	return {
		invitation: {
			role: invitation.role,
			clubName: invitation.clubName,
			name: invitation.name,
			email: invitation.email ?? '',
			/** Terisi bila undangannya untuk orang tua. */
			childName: invitation.childName
		},
		user: user && { name: user.name, email: user.email },
		isAdmin: user ? await isClubAdmin(db, user.id, invitation.clubId) : false,
		signInHref: `/masuk?ke=${encodeURIComponent(event.url.pathname)}`
	};
};

export const actions: Actions = {
	daftar: async (event) => {
		const { data, values, errors } = readForm(signUpSchema, await event.request.formData());
		if (!data) return fail(400, { values, errors });
		const db = await getDb();
		// Diperiksa sebelum akun dibuat, supaya tautan mati tidak meninggalkan akun tanpa klub.
		if (!(await findAny(db, event.params.token))) {
			return fail(400, { values, message: problems['tidak-berlaku'] });
		}
		const { userId, message } = await signUp(event, data);
		if (message !== null) return fail(400, { values, message });
		const { home } = await acceptAny(db, event.params.token, userId);
		redirect(303, home);
	},
	terima: async ({ locals, params, url }) => {
		if (!locals.userId) redirect(303, url.pathname);
		const { result, home } = await acceptAny(await getDb(), params.token, locals.userId);
		if (result !== 'diterima') return fail(400, { values: {}, message: problems[result] });
		redirect(303, home);
	}
};
