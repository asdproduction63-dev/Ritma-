import { error, json } from '@sveltejs/kit';
import { teamSchema } from '#lib/member-form.ts';
import { getTeamDetail, memberChanges, saveTeam } from '#lib/server/anggota.ts';
import { requireClubAdmin } from '#lib/server/guard.ts';
import { invalid, readUpdate } from '#lib/server/json-body.ts';
import type { RequestHandler } from './$types';

const NOT_FOUND = 'Kelompok tidak ditemukan.';

export const GET: RequestHandler = async ({ locals, params }) => {
	const db = await requireClubAdmin(locals, params.clubId);
	const team = await getTeamDetail(db, params.clubId, params.teamId);
	if (!team) error(404, NOT_FOUND);
	return json(team);
};

/** Tanpa `memberIds`, anggota tidak berubah. Bila dikirim, itu menjadi daftar anggota lengkap. */
export const PUT: RequestHandler = async ({ locals, params, request }) => {
	const db = await requireClubAdmin(locals, params.clubId);
	const current = await getTeamDetail(db, params.clubId, params.teamId);
	if (!current) error(404, NOT_FOUND);
	const { data, body, response } = await readUpdate(teamSchema, request);
	if (!data) return response;
	const before = current.members.map((m) => m.id);
	const members = await memberChanges(db, params.clubId, body.memberIds, before);
	if (!members) return invalid({ memberIds: 'Isi dengan id anak aktif di klub ini.' });
	const { id, errors } = await saveTeam(db, params.clubId, current.id, data, members);
	if (errors) return invalid(errors);
	if (!id) error(404, NOT_FOUND);
	return json(await getTeamDetail(db, params.clubId, id));
};
