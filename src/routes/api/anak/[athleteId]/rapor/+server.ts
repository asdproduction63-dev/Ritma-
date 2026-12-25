import { error, json } from '@sveltejs/kit';
import { requireChild } from '#lib/server/guard.ts';
import { getReportHistory } from '#lib/server/rapor.ts';
import type { RequestHandler } from './$types';

/** Untuk orang tua: semua rapor anaknya, terbaru dulu. Rincian satu bulan ada di `rapor/[period]`. */
export const GET: RequestHandler = async ({ locals, params }) => {
	const { db, child } = await requireChild(locals, params.athleteId);
	const history = await getReportHistory(db, child.clubId, child.id);
	if (!history) error(404, 'Data anak tidak ditemukan.');
	return json(history);
};
