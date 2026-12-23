import { error, fail, redirect } from '@sveltejs/kit';
import { todayInJakarta } from '#lib/format.ts';
import { athleteSchema, readForm, readGuardians } from '#lib/member-form.ts';
import { getAthlete, saveAthlete, teamChoices } from '#lib/server/anggota.ts';
import { usesLocalDatabase } from '#lib/server/db/index.ts';
import { requireAdminClub } from '#lib/server/guard.ts';
import { sampleLevel } from '#lib/server/rapor-mock.ts';
import { lastDay } from '#lib/report.ts';
import type { Actions, PageServerLoad } from './$types';

const NOT_FOUND = 'Data anak tidak ditemukan.';

export const load: PageServerLoad = async ({ locals, params }) => {
	const { db, club } = await requireAdminClub(locals);
	const athlete = await getAthlete(db, club.id, params.id);
	if (!athlete) error(404, NOT_FOUND);
	const today = todayInJakarta();
	const canReport = athlete.status === 'aktif' && athlete.joinedAt <= lastDay(today.slice(0, 7));
	return {
		today,
		currentLevel: usesLocalDatabase ? sampleLevel(athlete.id, today) : athlete.currentLevel,
		historyHref: `/rapor/${athlete.id}/riwayat`,
		reportHref: canReport ? `/rapor/${athlete.id}` : null,
		teams: await teamChoices(db, club.id, athlete.teamId),
		values: {
			fullName: athlete.fullName,
			birthDate: athlete.birthDate,
			gender: athlete.gender,
			joinedAt: athlete.joinedAt,
			teamId: athlete.teamId ?? '',
			status: athlete.status
		},
		guardians: athlete.guardians.map((g) => ({
			id: g.id,
			name: g.name,
			relation: g.relation,
			phone: g.phone ?? '',
			email: g.email ?? ''
		}))
	};
};

export const actions: Actions = {
	default: async ({ locals, params, request }) => {
		const { db, club } = await requireAdminClub(locals);
		const form = await request.formData();
		const guardians = readGuardians(form);
		const { data, values, errors } = readForm(athleteSchema(todayInJakarta()), form);
		const refuse = (errors: Record<string, string | undefined>) =>
			fail(400, {
				values,
				errors,
				guardians: guardians.values,
				guardianErrors: guardians.errors ?? []
			});
		if (!data || guardians.errors) return refuse(errors ?? {});
		const saved = await saveAthlete(db, club.id, params.id, data, guardians);
		if (!saved.id) {
			if (Object.keys(saved.errors ?? {}).length === 0) error(404, NOT_FOUND);
			return refuse(saved.errors ?? {});
		}
		redirect(303, '/anak?tersimpan=1');
	}
};
