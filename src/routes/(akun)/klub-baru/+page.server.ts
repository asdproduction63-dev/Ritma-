import { fail, redirect } from '@sveltejs/kit';
import { clubSchema, readForm } from '#lib/account-form.ts';
import { hasMembership } from '#lib/server/access.ts';
import { getDb } from '#lib/server/db/index.ts';
import { createFirstClub } from '#lib/server/klub.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	if (!locals.userId) redirect(303, '/masuk');
	if (await hasMembership(await getDb(), locals.userId)) redirect(303, '/');
};

export const actions: Actions = {
	default: async ({ locals, request }) => {
		if (!locals.userId) redirect(303, '/masuk');
		const { data, values, errors } = readForm(clubSchema, await request.formData());
		if (!data) return fail(400, { values, errors });
		await createFirstClub(await getDb(), locals.userId, data);
		redirect(303, '/');
	}
};
