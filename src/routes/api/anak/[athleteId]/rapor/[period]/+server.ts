import { error, json } from '@sveltejs/kit';
import { requireReportReader } from '#lib/server/guard.ts';
import { getReport } from '#lib/server/rapor.ts';
import type { RequestHandler } from './$types';

/** Satu rapor, `period` berbentuk YYYY-MM. Untuk pengurus klub, pelatih pembina, dan orang tua anak itu. */
export const GET: RequestHandler = async ({ locals, params }) => {
	const { db, clubId } = await requireReportReader(locals, params.athleteId);
	const report = await getReport(db, clubId, params.athleteId, params.period);
	if (!report) error(404, 'Rapor ini tidak ditemukan.');
	return json(report);
};
