import { error, fail, redirect } from '@sveltejs/kit';
import { requireAdminClub } from '#lib/server/guard.ts';
import { getGuardianAccounts, inviteGuardian, revokeGuardian } from '#lib/server/undangan-wali.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, params }) => {
	const { db, club } = await requireAdminClub(locals);
	const accounts = await getGuardianAccounts(db, club.id, params.id);
	if (!accounts) error(404, 'Data anak tidak ditemukan.');
	return { ...accounts, clubName: club.name, athleteHref: `/anak/${params.id}` };
};

const readGuardianId = async (request: Request) => String((await request.formData()).get('wali'));

export const actions: Actions = {
	undang: async ({ locals, params, request, url }) => {
		const { db, club } = await requireAdminClub(locals);
		const guardianId = await readGuardianId(request);
		const token = await inviteGuardian(db, club.id, params.id, guardianId, locals.userId);
		if (!token) return fail(400, { guardianId, link: null });
		return { guardianId, link: `${url.origin}/undangan/${token}` };
	},
	cabut: async ({ locals, params, request, url }) => {
		const { db, club } = await requireAdminClub(locals);
		await revokeGuardian(db, club.id, params.id, await readGuardianId(request));
		redirect(303, url.pathname);
	}
};
