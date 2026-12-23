import { listCoaches } from '#lib/server/anggota.ts';
import { requireAdminClub } from '#lib/server/guard.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	const { db, club } = await requireAdminClub(locals);
	return { coaches: await listCoaches(db, club.id) };
};
