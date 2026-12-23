import { requireCoach } from '#lib/server/guard.ts';
import { loadReportHistory } from '#lib/server/rapor-halaman.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, params, url }) => {
	const { db, coach } = await requireCoach(locals);
	return loadReportHistory({
		db,
		clubId: coach.clubId,
		athleteId: params.id,
		url,
		coachId: coach.id
	});
};
