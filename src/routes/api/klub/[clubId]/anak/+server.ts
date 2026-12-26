import { json } from '@sveltejs/kit';
import { todayInJakarta } from '#lib/format.ts';
import { athleteSchema } from '#lib/member-form.ts';
import { getAthleteDetail, listAthletes, saveAthlete } from '#lib/server/anggota.ts';
import { requireClubAdmin } from '#lib/server/guard.ts';
import { guardiansFrom, invalid, readBody } from '#lib/server/json-body.ts';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ locals, params }) => {
	const db = await requireClubAdmin(locals, params.clubId);
	return json(await listAthletes(db, params.clubId));
};

/** Data anak, ditambah `guardians` berisi `name`, `relation`, `phone`, dan `email`. */
export const POST: RequestHandler = async ({ locals, params, request }) => {
	const db = await requireClubAdmin(locals, params.clubId);
	const { data, body, response } = await readBody(athleteSchema(todayInJakarta()), request);
	if (!data) return response;
	const guardians = guardiansFrom(body.guardians ?? [], []);
	if (guardians.errors) return invalid({ guardians: guardians.errors });
	const { id, errors } = await saveAthlete(db, params.clubId, null, data, guardians);
	if (errors) return invalid(errors);
	return json(await getAthleteDetail(db, params.clubId, id), { status: 201 });
};
