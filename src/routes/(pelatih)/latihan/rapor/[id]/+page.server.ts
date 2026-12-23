import { requireCoach } from '#lib/server/guard.ts';
import { loadReportForm, saveReportForm } from '#lib/server/rapor-halaman.ts';
import type { Actions, PageServerLoad } from './$types';

async function target(locals: App.Locals, athleteId: string, url: URL) {
	const { db, coach } = await requireCoach(locals);
	return { db, clubId: coach.clubId, athleteId, url, coachId: coach.id };
}

export const load: PageServerLoad = async ({ locals, params, url }) =>
	loadReportForm(await target(locals, params.id, url));

export const actions: Actions = {
	default: async ({ locals, params, url, request }) =>
		saveReportForm(await target(locals, params.id, url), request, '/latihan/rapor')
};
