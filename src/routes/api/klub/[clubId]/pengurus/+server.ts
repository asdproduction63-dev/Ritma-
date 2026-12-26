import { error, json } from '@sveltejs/kit';
import { requireClubAdmin } from '#lib/server/guard.ts';
import { readJsonObject } from '#lib/server/json-body.ts';
import { getClubAccess, promoteCoach } from '#lib/server/undangan-pengurus.ts';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ locals, params }) => {
	const db = await requireClubAdmin(locals, params.clubId);
	return json((await getClubAccess(db, params.clubId)).admins);
};

/** `coachId` pelatih yang sudah punya akun. Peran pelatihnya tetap. */
export const POST: RequestHandler = async ({ locals, params, request }) => {
	const db = await requireClubAdmin(locals, params.clubId);
	const { coachId } = await readJsonObject(request);
	if (typeof coachId !== 'string' || !(await promoteCoach(db, params.clubId, coachId))) {
		error(409, 'Pelatih ini belum punya akun, nonaktif, atau sudah menjadi pengurus klub.');
	}
	return json((await getClubAccess(db, params.clubId)).admins, { status: 201 });
};
