import { redirect } from '@sveltejs/kit';
import { requireChild } from '#lib/server/guard.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, params }) => {
	const { child } = await requireChild(locals, params.id);
	redirect(303, `/ortu/${child.id}/jadwal`);
};
