import { fail, redirect } from '@sveltejs/kit';
import { readForm, safeNext, signInSchema } from '#lib/account-form.ts';
import { usesLocalDatabase } from '#lib/server/db/index.ts';
import { DEMO_LOGIN, DEMO_PARENT_LOGIN } from '#lib/server/db/seed.ts';
import { signIn } from '#lib/server/login.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = ({ locals, url }) => {
	if (locals.userId) redirect(303, safeNext(url.searchParams.get('ke')));
	return {
		passwordChanged: url.searchParams.get('sandi') === 'baru',
		demo: usesLocalDatabase ? { admin: DEMO_LOGIN, parentEmail: DEMO_PARENT_LOGIN.email } : null
	};
};

export const actions: Actions = {
	default: async (event) => {
		const { data, values, errors } = readForm(signInSchema, await event.request.formData());
		if (!data) return fail(400, { values, errors });
		const message = await signIn(event, data.email, data.password);
		if (message) return fail(400, { values, message });
		redirect(303, safeNext(event.url.searchParams.get('ke')));
	}
};
