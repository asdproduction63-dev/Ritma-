import { fail, redirect } from '@sveltejs/kit';
import { readForm, signUpSchema } from '#lib/account-form.ts';
import { isClubAdmin } from '#lib/server/access.ts';
import { getDb } from '#lib/server/db/index.ts';
import { readUser, signUp } from '#lib/server/login.ts';
import { acceptInvitation, findInvitation } from '#lib/server/undangan.ts';
import type { Actions, PageServerLoad } from './$types';

const problems = {
	'tidak-berlaku': 'Undangan ini sudah tidak berlaku.',
	'sudah-pelatih': 'Akun ini sudah terhubung ke pelatih lain di klub yang sama.'
};

export const load: PageServerLoad = async (event) => {
	// Tautan ini berfungsi seperti kunci, jadi tidak disimpan dan tidak diteruskan ke situs lain.
	event.setHeaders({ 'cache-control': 'no-store', 'referrer-policy': 'same-origin' });
	const db = await getDb();
	const invitation = await findInvitation(db, event.params.token);
	if (!invitation) return { invitation: null, user: null, isAdmin: false, signInHref: '/masuk' };
	const user = event.locals.userId ? await readUser(event) : null;
	return {
		invitation: {
			clubName: invitation.clubName,
			coachName: invitation.coachName,
			coachEmail: invitation.coachEmail ?? ''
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
		if (!(await findInvitation(db, event.params.token))) {
			return fail(400, { values, message: problems['tidak-berlaku'] });
		}
		const { userId, message } = await signUp(event, data);
		if (message !== null) return fail(400, { values, message });
		await acceptInvitation(db, event.params.token, userId);
		redirect(303, '/');
	},
	terima: async ({ locals, params, url }) => {
		if (!locals.userId) redirect(303, url.pathname);
		const result = await acceptInvitation(await getDb(), params.token, locals.userId);
		if (result !== 'diterima') return fail(400, { values: {}, message: problems[result] });
		redirect(303, '/latihan');
	}
};
