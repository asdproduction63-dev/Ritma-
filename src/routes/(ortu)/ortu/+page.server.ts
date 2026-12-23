import { requireParent } from '#lib/server/guard.ts';
import { loadParentHome } from '#lib/server/portal-halaman.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, url }) => {
	const { db, children } = await requireParent(locals);
	return loadParentHome(db, children, url);
};
