import { error, json } from '@sveltejs/kit';
import { todayInJakarta } from '#lib/format.ts';
import { athleteSchema } from '#lib/member-form.ts';
import { getAthleteDetail, saveAthlete } from '#lib/server/anggota.ts';
import { requireClubAdmin } from '#lib/server/guard.ts';
import { guardiansFrom, invalid, readUpdate } from '#lib/server/json-body.ts';
import type { RequestHandler } from './$types';

const NOT_FOUND = 'Data anak tidak ditemukan.';

export const GET: RequestHandler = async ({ locals, params }) => {
	const db = await requireClubAdmin(locals, params.clubId);
	const athlete = await getAthleteDetail(db, params.clubId, params.athleteId);
	if (!athlete) error(404, NOT_FOUND);
	return json(athlete);
};

/** Tanpa `guardians`, wali tidak berubah. Bila dikirim, wali yang tidak ada di daftarnya dihapus. */
export const PUT: RequestHandler = async ({ locals, params, request }) => {
	const db = await requireClubAdmin(locals, params.clubId);
	const current = await getAthleteDetail(db, params.clubId, params.athleteId);
	if (!current) error(404, NOT_FOUND);
	const { data, body, response } = await readUpdate(athleteSchema(todayInJakarta()), request);
	if (!data) return response;
	const guardians =
		body.guardians === undefined
			? { save: [], remove: [], errors: null }
			: guardiansFrom(body.guardians, current.guardians.map((g) => g.id));
	if (guardians.errors) return invalid({ guardians: guardians.errors });
	const { id, errors } = await saveAthlete(db, params.clubId, current.id, data, guardians);
	if (errors) return invalid(errors);
	if (!id) error(404, NOT_FOUND);
	return json(await getAthleteDetail(db, params.clubId, id));
};
