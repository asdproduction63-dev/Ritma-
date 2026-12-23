import { usesLocalDatabase } from '#lib/server/db/index.ts';
import { requireCoach } from '#lib/server/guard.ts';
import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = async ({ locals }) => {
	const { coach } = await requireCoach(locals);
	return { clubName: coach.clubName, usesSampleData: usesLocalDatabase };
};
