import { fail, redirect } from '@sveltejs/kit';
import { readForm, signUpSchema } from '#lib/account-form.ts';
import { isClubAdmin } from '#lib/server/access.ts';
import { getDb } from '#lib/server/db/index.ts';
import { readUser, signUp } from '#lib/server/login.ts';
import {
	acceptAnyInvitation,
	findAnyInvitation,
	invitationProblems
} from '#lib/server/terima-undangan.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async (event) => {
	// Tautan ini berfungsi seperti kunci, jadi tidak disimpan dan tidak diteruskan ke situs lain.
	event.setHeaders({ 'cache-control': 'no-store', 'referrer-policy': 'same-origin' });
	const db = await getDb();
	const invitation = await findAnyInvitation(db, event.params.token);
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
		if (!(await findAnyInvitation(db, event.params.token))) {
			return fail(400, { values, message: invitationProblems['tidak-berlaku'] });
		}
		const { userId, message } = await signUp(event, data);
		if (message !== null) return fail(400, { values, message });
		const { home } = await acceptAnyInvitation(db, event.params.token, userId);
		redirect(303, home);
	},
	terima: async ({ locals, params, url }) => {
		if (!locals.userId) redirect(303, url.pathname);
		const { result, home } = await acceptAnyInvitation(await getDb(), params.token, locals.userId);
		if (result !== 'diterima') return fail(400, { values: {}, message: invitationProblems[result] });
		redirect(303, home);
	}
};
