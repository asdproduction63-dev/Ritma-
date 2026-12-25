import { error, json } from '@sveltejs/kit';
import { requireClubAdmin } from '#lib/server/guard.ts';
import { getReportHistory } from '#lib/server/rapor.ts';
import type { RequestHandler } from './$types';

/** Semua rapor anak ini, terbaru lebih dulu, termasuk milik anak yang sudah nonaktif. */
export const GET: RequestHandler = async ({ locals, params }) => {
	const db = await requireClubAdmin(locals, params.clubId);
	const history = await getReportHistory(db, params.clubId, params.athleteId);
	if (!history) error(404, 'Anak ini tidak ditemukan.');
	return json(history);
};
