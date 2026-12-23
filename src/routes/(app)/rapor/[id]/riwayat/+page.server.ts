import { requireAdminClub } from '#lib/server/guard.ts';
import { loadReportHistory } from '#lib/server/rapor-halaman.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, params, url }) => {
	const { db, club } = await requireAdminClub(locals);
	return loadReportHistory({
		db,
		clubId: club.id,
		athleteId: params.id,
		url
	});
};
