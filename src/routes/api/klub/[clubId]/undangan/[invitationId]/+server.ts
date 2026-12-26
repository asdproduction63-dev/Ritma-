import { error } from '@sveltejs/kit';
import { requireClubAdmin } from '#lib/server/guard.ts';
import { cancelAdminInvitation } from '#lib/server/undangan-pengurus.ts';
import type { RequestHandler } from './$types';

/** Hanya untuk undangan pengurus. Undangan pelatih dan orang tua diganti dengan membuat yang baru. */
export const DELETE: RequestHandler = async ({ locals, params }) => {
	const db = await requireClubAdmin(locals, params.clubId);
	if (!(await cancelAdminInvitation(db, params.clubId, params.invitationId))) {
		error(404, 'Undangan tidak ditemukan.');
	}
	return new Response(null, { status: 204 });
};
