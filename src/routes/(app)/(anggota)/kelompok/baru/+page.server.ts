import { fail, redirect } from '@sveltejs/kit';
import { readForm, readMembers, teamSchema } from '#lib/member-form.ts';
import { coachChoices, listMemberChoices, saveTeam } from '#lib/server/anggota.ts';
import { requireAdminClub } from '#lib/server/guard.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	const { db, club } = await requireAdminClub(locals);
	const [coaches, athletes] = await Promise.all([
		coachChoices(db, club.id, null),
		listMemberChoices(db, club.id)
	]);
	return { coaches, athletes };
};

export const actions: Actions = {
	default: async ({ locals, request }) => {
		const { db, club } = await requireAdminClub(locals);
		const form = await request.formData();
		const members = readMembers(form);
		const { data, values, errors } = readForm(teamSchema, form);
		if (!data) return fail(400, { values, errors, checked: members.checked });
		const saved = await saveTeam(db, club.id, null, data, members);
		if (saved.errors) return fail(400, { values, errors: saved.errors, checked: members.checked });
		redirect(303, '/kelompok?tersimpan=1');
	}
};
