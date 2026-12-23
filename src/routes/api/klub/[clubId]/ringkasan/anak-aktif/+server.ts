import { json } from '@sveltejs/kit';
import { requireClubAdmin } from '#lib/server/guard.ts';
import { getActiveTeams } from '#lib/server/ringkasan.ts';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ locals, params }) => {
	const db = await requireClubAdmin(locals, params.clubId);
	return json(await getActiveTeams(db, params.clubId));
};
