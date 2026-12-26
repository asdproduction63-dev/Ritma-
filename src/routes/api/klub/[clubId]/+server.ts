import { json } from '@sveltejs/kit';
import { clubSchema } from '#lib/account-form.ts';
import { requireClubAdmin } from '#lib/server/guard.ts';
import { readBody } from '#lib/server/json-body.ts';
import { getClubProfile, updateClub } from '#lib/server/klub.ts';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ locals, params }) => {
	const db = await requireClubAdmin(locals, params.clubId);
	return json(await getClubProfile(db, params.clubId));
};

/** Mengganti seluruh profil. Kolom yang tidak dikirim dianggap kosong, sama seperti di formulir. */
export const PUT: RequestHandler = async ({ locals, params, request }) => {
	const db = await requireClubAdmin(locals, params.clubId);
	const { data, response } = await readBody(clubSchema, request);
	if (!data) return response;
	await updateClub(db, params.clubId, data);
	return json(await getClubProfile(db, params.clubId));
};
