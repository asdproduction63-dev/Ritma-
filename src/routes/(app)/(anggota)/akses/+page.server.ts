import { fail, redirect } from '@sveltejs/kit';
import { requireAdminClub } from '#lib/server/guard.ts';
import { createPasswordReset } from '#lib/server/sandi.ts';
import { cancelAdminInvitation, getClubAccess, revokeAdmin } from '#lib/server/undangan-pengurus.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	const { db, club } = await requireAdminClub(locals);
	return { ...(await getClubAccess(db, club.id)), userId: locals.userId };
};

const readUserId = async (request: Request) => String((await request.formData()).get('akun'));

export const actions: Actions = {
	batal: async ({ locals, request, url }) => {
		const { db, club } = await requireAdminClub(locals);
		await cancelAdminInvitation(db, club.id, String((await request.formData()).get('undangan')));
		redirect(303, url.pathname);
	},
	cabut: async ({ locals, request, url }) => {
		const { db, club } = await requireAdminClub(locals);
		await revokeAdmin(db, club.id, await readUserId(request), locals.userId!);
		redirect(303, url.pathname);
	},
	sandi: async ({ locals, request, url }) => {
		const { db, club } = await requireAdminClub(locals);
		const userId = await readUserId(request);
		const token = await createPasswordReset(db, club.id, userId);
		if (!token) return fail(400, { userId, resetLink: null });
		return { userId, resetLink: `${url.origin}/atur-sandi/${token}` };
	}
};
