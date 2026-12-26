import { json } from '@sveltejs/kit';
import { coachSchema } from '#lib/member-form.ts';
import { getCoachDetail, listCoaches, saveCoach } from '#lib/server/anggota.ts';
import { requireClubAdmin } from '#lib/server/guard.ts';
import { invalid, readBody } from '#lib/server/json-body.ts';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ locals, params }) => {
	const db = await requireClubAdmin(locals, params.clubId);
	return json(await listCoaches(db, params.clubId));
};

export const POST: RequestHandler = async ({ locals, params, request }) => {
	const db = await requireClubAdmin(locals, params.clubId);
	const { data, response } = await readBody(coachSchema, request);
	if (!data) return response;
	const { id, errors } = await saveCoach(db, params.clubId, null, data);
	if (errors) return invalid(errors);
	return json(await getCoachDetail(db, params.clubId, id), { status: 201 });
};
