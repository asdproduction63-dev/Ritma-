import { error } from '@sveltejs/kit';
import { requireClubAdmin } from '#lib/server/guard.ts';
import { revokeGuardian } from '#lib/server/undangan-wali.ts';
import type { RequestHandler } from './$types';

/** Melepas akun orang tua dari anak ini saja. Data walinya tetap ada. */
export const DELETE: RequestHandler = async ({ locals, params }) => {
	const db = await requireClubAdmin(locals, params.clubId);
	if (!(await revokeGuardian(db, params.clubId, params.athleteId, params.guardianId))) {
		error(404, 'Wali ini tidak ditemukan atau tidak punya akun.');
	}
	return new Response(null, { status: 204 });
};
