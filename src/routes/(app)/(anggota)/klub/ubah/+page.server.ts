import { fail, redirect } from '@sveltejs/kit';
import { clubSchema, readForm, type Values } from '#lib/account-form.ts';
import { requireAdminClub } from '#lib/server/guard.ts';
import { getClubProfile, updateClub } from '#lib/server/klub.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	const { db, club } = await requireAdminClub(locals);
	const profile = await getClubProfile(db, club.id);
	const values: Values = {
		...profile,
		address: profile.address ?? '',
		description: profile.description ?? ''
	};
	return { values };
};

export const actions: Actions = {
	default: async ({ locals, request }) => {
		const { db, club } = await requireAdminClub(locals);
		const { data, values, errors } = readForm(clubSchema, await request.formData());
		if (!data) return fail(400, { values, errors });
		await updateClub(db, club.id, data);
		redirect(303, '/klub?tersimpan=1');
	}
};
