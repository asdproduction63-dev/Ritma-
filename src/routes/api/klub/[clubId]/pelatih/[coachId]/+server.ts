import { error, json } from '@sveltejs/kit';
import { coachSchema } from '#lib/member-form.ts';
import { getCoachDetail, saveCoach } from '#lib/server/anggota.ts';
import { requireClubAdmin } from '#lib/server/guard.ts';
import { readUpdate } from '#lib/server/json-body.ts';
import type { RequestHandler } from './$types';

const NOT_FOUND = 'Pelatih tidak ditemukan.';

export const GET: RequestHandler = async ({ locals, params }) => {
	const db = await requireClubAdmin(locals, params.clubId);
	const coach = await getCoachDetail(db, params.clubId, params.coachId);
	if (!coach) error(404, NOT_FOUND);
	return json(coach);
};

export const PUT: RequestHandler = async ({ locals, params, request }) => {
	const db = await requireClubAdmin(locals, params.clubId);
	const { data, response } = await readUpdate(coachSchema, request);
	if (!data) return response;
	const { id } = await saveCoach(db, params.clubId, params.coachId, data);
	if (!id) error(404, NOT_FOUND);
	return json(await getCoachDetail(db, params.clubId, id));
};
