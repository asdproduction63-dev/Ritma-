import { requireChild } from '#lib/server/guard.ts';
import { loadReportHistory } from '#lib/server/rapor-halaman.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, params, url }) => {
	const { db, child } = await requireChild(locals, params.id);
	return loadReportHistory({ db, clubId: child.clubId, athleteId: child.id, url });
};
