import { error, fail, redirect } from '@sveltejs/kit';
import { coachSchema, readForm } from '#lib/member-form.ts';
import { getCoach, saveCoach } from '#lib/server/anggota.ts';
import { requireAdminClub } from '#lib/server/guard.ts';
import type { Actions, PageServerLoad } from './$types';

const NOT_FOUND = 'Pelatih tidak ditemukan.';

export const load: PageServerLoad = async ({ locals, params }) => {
	const { db, club } = await requireAdminClub(locals);
	const coach = await getCoach(db, club.id, params.id);
	if (!coach) error(404, NOT_FOUND);
	return {
		hasAccount: coach.userId !== null,
		accountHref: `/pelatih/${coach.id}/akun`,
		values: {
			name: coach.name,
			phone: coach.phone ?? '',
			email: coach.email ?? '',
			specialty: coach.specialty ?? '',
			status: coach.isActive ? 'aktif' : 'nonaktif'
		}
	};
};

export const actions: Actions = {
	default: async ({ locals, params, request }) => {
		const { db, club } = await requireAdminClub(locals);
		const { data, values, errors } = readForm(coachSchema, await request.formData());
		if (!data) return fail(400, { values, errors });
		const { id } = await saveCoach(db, club.id, params.id, data);
		if (!id) error(404, NOT_FOUND);
		redirect(303, '/pelatih?tersimpan=1');
	}
};
