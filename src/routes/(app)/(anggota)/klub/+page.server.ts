import { requireAdminClub } from '#lib/server/guard.ts';
import { getClubProfile } from '#lib/server/klub.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	const { db, club } = await requireAdminClub(locals);
	return { profile: await getClubProfile(db, club.id) };
};
