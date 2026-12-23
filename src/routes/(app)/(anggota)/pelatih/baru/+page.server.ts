import { fail, redirect } from '@sveltejs/kit';
import { coachSchema, readForm } from '#lib/member-form.ts';
import { saveCoach } from '#lib/server/anggota.ts';
import { requireAdminClub } from '#lib/server/guard.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	await requireAdminClub(locals);
};

export const actions: Actions = {
	default: async ({ locals, request }) => {
		const { db, club } = await requireAdminClub(locals);
		const { data, values, errors } = readForm(coachSchema, await request.formData());
		if (!data) return fail(400, { values, errors });
		await saveCoach(db, club.id, null, data);
		redirect(303, '/pelatih?tersimpan=1');
	}
};
