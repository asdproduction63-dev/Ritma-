import { requireCoach } from '#lib/server/guard.ts';
import { loadReportPage } from '#lib/server/rapor-halaman.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, url }) => {
	const { db, coach } = await requireCoach(locals);
	return loadReportPage(db, coach.clubId, url, coach.id);
};
