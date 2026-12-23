import { error, json } from '@sveltejs/kit';
import { requireClubAdmin } from '#lib/server/guard.ts';
import { getSession } from '#lib/server/jadwal.ts';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ locals, params }) => {
	const db = await requireClubAdmin(locals, params.clubId);
	const session = await getSession(db, params.clubId, params.sessionId);
	if (!session) error(404, 'Sesi latihan ini tidak ditemukan.');
	return json(session);
};
