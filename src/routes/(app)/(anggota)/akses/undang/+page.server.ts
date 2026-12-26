import { fail } from '@sveltejs/kit';
import { adminSchema, readForm } from '#lib/member-form.ts';
import { requireAdminClub } from '#lib/server/guard.ts';
import { inviteAdmin } from '#lib/server/undangan-pengurus.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	const { club } = await requireAdminClub(locals);
	return { clubName: club.name };
};

export const actions: Actions = {
	default: async ({ locals, request, url }) => {
		const { db, club } = await requireAdminClub(locals);
		const { data, values, errors } = readForm(adminSchema, await request.formData());
		if (!data) return fail(400, { values, errors });
		const token = await inviteAdmin(db, club.id, data, locals.userId);
		return { invited: { ...data, link: `${url.origin}/undangan/${token}` } };
	}
};
