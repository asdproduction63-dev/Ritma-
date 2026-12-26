import { json } from '@sveltejs/kit';
import { teamSchema } from '#lib/member-form.ts';
import { getTeamDetail, listTeams, memberChanges, saveTeam } from '#lib/server/anggota.ts';
import { requireClubAdmin } from '#lib/server/guard.ts';
import { invalid, readBody } from '#lib/server/json-body.ts';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ locals, params }) => {
	const db = await requireClubAdmin(locals, params.clubId);
	return json(await listTeams(db, params.clubId));
};

/** Data kelompok, ditambah `memberIds` berisi id anak. Anak dari kelompok lain ikut dipindahkan. */
export const POST: RequestHandler = async ({ locals, params, request }) => {
	const db = await requireClubAdmin(locals, params.clubId);
	const { data, body, response } = await readBody(teamSchema, request);
	if (!data) return response;
	const members = await memberChanges(db, params.clubId, body.memberIds, []);
	if (!members) return invalid({ memberIds: 'Isi dengan id anak aktif di klub ini.' });
	const { id, errors } = await saveTeam(db, params.clubId, null, data, members);
	if (errors) return invalid(errors);
	return json(await getTeamDetail(db, params.clubId, id), { status: 201 });
};
