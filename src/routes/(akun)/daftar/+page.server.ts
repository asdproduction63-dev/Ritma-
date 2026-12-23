import { fail, redirect } from '@sveltejs/kit';
import { readForm, signUpSchema } from '#lib/account-form.ts';
import { signUp } from '#lib/server/login.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = ({ locals }) => {
	if (locals.userId) redirect(303, '/');
};

export const actions: Actions = {
	default: async (event) => {
		const { data, values, errors } = readForm(signUpSchema, await event.request.formData());
		if (!data) return fail(400, { values, errors });
		const { message } = await signUp(event, data);
		if (message) return fail(400, { values, message });
		redirect(303, '/klub-baru');
	}
};
