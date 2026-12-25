import { json } from '@sveltejs/kit';
import { timeInJakarta, todayInJakarta } from '#lib/format.ts';
import { countAttendance, HISTORY_DAYS } from '#lib/parent.ts';
import { requireChild } from '#lib/server/guard.ts';
import { getChildSchedule } from '#lib/server/portal.ts';
import type { RequestHandler } from './$types';

/** Untuk orang tua: kehadiran anaknya dalam 90 hari terakhir, terbaru dulu, dan jumlah tiap status. */
export const GET: RequestHandler = async ({ locals, params }) => {
	const { db, child } = await requireChild(locals, params.athleteId);
	const { attended } = await getChildSchedule(db, child, todayInJakarta(), timeInJakarta());
	const counts = countAttendance(attended).map(({ id, count }) => [id, count]);
	return json({
		days: HISTORY_DAYS,
		summary: { total: attended.length, ...Object.fromEntries(counts) },
		sessions: attended
	});
};
