import { requireAdminClub } from '#lib/server/guard.ts';
import { loadReportPage } from '#lib/server/rapor-halaman.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, url }) => {
	const { db, club } = await requireAdminClub(locals);
	return loadReportPage(db, club.id, url);
};
