import { json } from '@sveltejs/kit';
import { requireChild } from '#lib/server/guard.ts';
import { getChildOverview } from '#lib/server/portal-halaman.ts';
import type { RequestHandler } from './$types';

/** Untuk orang tua: latihan berikutnya, kehadiran 30 hari, tagihan terbuka, dan rapor terbaru anaknya. */
export const GET: RequestHandler = async ({ locals, params }) => {
	const { db, child } = await requireChild(locals, params.athleteId);
	return json(await getChildOverview(db, child));
};
