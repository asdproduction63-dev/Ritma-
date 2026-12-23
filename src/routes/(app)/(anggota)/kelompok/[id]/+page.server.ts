import { error, fail, redirect } from '@sveltejs/kit';
import { readForm, readMembers, teamSchema } from '#lib/member-form.ts';
import { coachChoices, getTeam, listMemberChoices, saveTeam } from '#lib/server/anggota.ts';
import { requireAdminClub } from '#lib/server/guard.ts';
import type { Actions, PageServerLoad } from './$types';

const NOT_FOUND = 'Kelompok tidak ditemukan.';

export const load: PageServerLoad = async ({ locals, params }) => {
	const { db, club } = await requireAdminClub(locals);
	const team = await getTeam(db, club.id, params.id);
	if (!team) error(404, NOT_FOUND);
	const [coaches, athletes] = await Promise.all([
		coachChoices(db, club.id, team.coachId),
		listMemberChoices(db, club.id)
	]);
	return {
		teamId: team.id,
		coaches,
		athletes,
		checked: athletes.filter((a) => a.teamId === team.id).map((a) => a.id),
		values: {
			name: team.name,
			ageGroup: team.ageGroup ?? '',
			levelName: team.levelName ?? '',
			coachId: team.coachId ?? '',
			status: team.isActive ? 'aktif' : 'nonaktif'
		}
	};
};

export const actions: Actions = {
	default: async ({ locals, params, request }) => {
		const { db, club } = await requireAdminClub(locals);
		const form = await request.formData();
		const members = readMembers(form);
		const { data, values, errors } = readForm(teamSchema, form);
		if (!data) return fail(400, { values, errors, checked: members.checked });
		const saved = await saveTeam(db, club.id, params.id, data, members);
		if (!saved.id) {
			if (Object.keys(saved.errors ?? {}).length === 0) error(404, NOT_FOUND);
			return fail(400, { values, errors: saved.errors ?? {}, checked: members.checked });
		}
		redirect(303, '/kelompok?tersimpan=1');
	}
};
