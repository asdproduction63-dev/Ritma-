import { error } from '@sveltejs/kit';
import { requireClubAdmin } from '#lib/server/guard.ts';
import { revokeAdmin } from '#lib/server/undangan-pengurus.ts';
import type { RequestHandler } from './$types';

export const DELETE: RequestHandler = async ({ locals, params }) => {
	const db = await requireClubAdmin(locals, params.clubId);
	if (params.userId === locals.userId) error(409, 'Anda tidak bisa mencabut akses Anda sendiri.');
	if (!(await revokeAdmin(db, params.clubId, params.userId, locals.userId!))) {
		error(404, 'Pengurus tidak ditemukan.');
	}
	return new Response(null, { status: 204 });
};
