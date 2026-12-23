import { requireChild } from '#lib/server/guard.ts';
import { loadChildInvoices } from '#lib/server/portal-halaman.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, params, url }) => {
	const { db, child } = await requireChild(locals, params.id);
	return { name: child.name, ...(await loadChildInvoices(db, child, url)) };
};
