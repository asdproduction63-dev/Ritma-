import { usesLocalDatabase } from '#lib/server/db/index.ts';
import { requireAdminClub } from '#lib/server/guard.ts';
import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = async ({ locals }) => {
	const { club } = await requireAdminClub(locals);
	return { clubName: club.name, usesSampleData: usesLocalDatabase };
};
