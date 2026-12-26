import { error } from '@sveltejs/kit';
import { requireClubAdmin } from '#lib/server/guard.ts';
import { revokeCoach } from '#lib/server/undangan.ts';
import type { RequestHandler } from './$types';

/** Melepas akun dari pelatih ini. Datanya tetap ada. */
export const DELETE: RequestHandler = async ({ locals, params }) => {
	const db = await requireClubAdmin(locals, params.clubId);
	if (!(await revokeCoach(db, params.clubId, params.coachId))) {
		error(404, 'Pelatih ini tidak ditemukan atau tidak punya akun.');
	}
	return new Response(null, { status: 204 });
};
