import { error, fail, redirect } from '@sveltejs/kit';
import { requireAdminClub } from '#lib/server/guard.ts';
import { getCoachAccount, inviteCoach, revokeCoach } from '#lib/server/undangan.ts';
import type { Actions, PageServerLoad } from './$types';

async function findAccount(locals: App.Locals, id: string) {
	const { db, club } = await requireAdminClub(locals);
	const account = await getCoachAccount(db, club.id, id);
	if (!account) error(404, 'Pelatih tidak ditemukan.');
	return { db, club, account };
}

export const load: PageServerLoad = async ({ locals, params }) => {
	const { club, account } = await findAccount(locals, params.id);
	return { account, clubName: club.name, coachHref: `/pelatih/${params.id}` };
};

export const actions: Actions = {
	undang: async ({ locals, params, url }) => {
		const { db, club } = await findAccount(locals, params.id);
		const token = await inviteCoach(db, club.id, params.id, locals.userId);
		if (!token) return fail(400, { link: null });
		return { link: `${url.origin}/undangan/${token}` };
	},
	cabut: async ({ locals, params, url }) => {
		const { db, club } = await findAccount(locals, params.id);
		await revokeCoach(db, club.id, params.id);
		redirect(303, url.pathname);
	}
};
