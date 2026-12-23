import { fail, redirect } from '@sveltejs/kit';
import { todayInJakarta } from '#lib/format.ts';
import { athleteSchema, readForm, readGuardians } from '#lib/member-form.ts';
import { saveAthlete, teamChoices } from '#lib/server/anggota.ts';
import { requireAdminClub } from '#lib/server/guard.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, url }) => {
	const { db, club } = await requireAdminClub(locals);
	const today = todayInJakarta();
	const teams = await teamChoices(db, club.id, null);
	return {
		today,
		teams,
		/** Berganti tiap kali satu anak tersimpan, supaya formulirnya kembali kosong. */
		previous: url.searchParams.get('sebelumnya'),
		values: {
			teamId: teams.find((t) => t.id === url.searchParams.get('kelompok'))?.id ?? '',
			joinedAt: today
		}
	};
};

export const actions: Actions = {
	default: async ({ locals, request }) => {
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
		const saved = await saveAthlete(db, club.id, null, data, guardians);
		if (saved.errors) return refuse(saved.errors);
		if (!form.has('lagi')) redirect(303, '/anak?tersimpan=1');
		const next = new URLSearchParams({ sebelumnya: saved.id, kelompok: data.teamId ?? '' });
		redirect(303, `/anak/baru?${next}`);
	}
};
