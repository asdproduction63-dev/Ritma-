import { json } from '@sveltejs/kit';
import { todayInJakarta } from '#lib/format.ts';
import { requireClubAdmin } from '#lib/server/guard.ts';
import { getDashboardSummary } from '#lib/server/ringkasan.ts';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ locals, params }) => {
	const db = await requireClubAdmin(locals, params.clubId);
	return json(await getDashboardSummary(db, params.clubId, todayInJakarta()));
};
