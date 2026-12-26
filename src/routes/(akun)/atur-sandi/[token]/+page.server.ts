import { fail, redirect } from '@sveltejs/kit';
import { passwordSchema, readForm } from '#lib/account-form.ts';
import { getDb } from '#lib/server/db/index.ts';
import { isResetValid, resetPassword } from '#lib/server/sandi.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ params, setHeaders }) => {
	// Tautan ini berfungsi seperti kunci, jadi tidak disimpan dan tidak diteruskan ke situs lain.
	setHeaders({ 'cache-control': 'no-store', 'referrer-policy': 'same-origin' });
	return { valid: await isResetValid(await getDb(), params.token) };
};

export const actions: Actions = {
	default: async ({ params, request }) => {
		const { data, errors } = readForm(passwordSchema, await request.formData());
		if (!data) return fail(400, { errors });
		// Bila ditolak, load berjalan ulang dan halaman menampilkan bahwa tautannya tidak berlaku.
		if (!(await resetPassword(await getDb(), params.token, data.password))) {
			return fail(400, { errors: {} });
		}
		redirect(303, '/masuk?sandi=baru');
	}
};
