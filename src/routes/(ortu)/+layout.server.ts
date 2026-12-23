import { usesLocalDatabase } from '#lib/server/db/index.ts';
import { requireParent } from '#lib/server/guard.ts';
import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = async ({ locals }) => {
	const { children } = await requireParent(locals);
	return {
		clubName: [...new Set(children.map((c) => c.clubName))].join(', '),
		usesSampleData: usesLocalDatabase
	};
};
