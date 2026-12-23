import { fail, redirect } from '@sveltejs/kit';
import { todayInJakarta } from '#lib/format.ts';
import { parseScheduleQuery, scheduleHref } from '#lib/schedule.ts';
import { requireAdminClub } from '#lib/server/guard.ts';
import { mockCoaches, mockCreateSession, mockTeams } from '#lib/server/schedule-mock.ts';
import { readSessionValues, validateSession, type SessionErrors } from '#lib/session-form.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, url }) => {
	await requireAdminClub(locals);
	const today = todayInJakarta();
	const query = parseScheduleQuery(url.searchParams, today);
	const team = mockTeams.find((t) => t.id === query.teamId);
	return {
		teams: mockTeams,
		coaches: mockCoaches,
		cancelHref: scheduleHref(query, today),
		initial: {
			teamId: team?.id ?? '',
			coachId: team?.coachId ?? '',
			title: '',
			date: query.view === 'hari' ? query.date : '',
			startTime: '',
			endTime: '',
			location: '',
			note: ''
		}
	};
};

export const actions: Actions = {
	default: async ({ locals, request }) => {
		await requireAdminClub(locals);
		const values = readSessionValues(await request.formData());
		const { data, errors } = validateSession(values);
		if (!data) return fail(400, { values, errors });

		const unknown: SessionErrors = {};
		if (!mockTeams.some((t) => t.id === data.teamId)) unknown.teamId = 'Kelompok tidak ditemukan.';
		if (data.coachId && !mockCoaches.some((c) => c.id === data.coachId)) {
			unknown.coachId = 'Pelatih tidak ditemukan.';
		}
		if (Object.keys(unknown).length > 0) return fail(400, { values, errors: unknown });

		mockCreateSession(data);
		const href = scheduleHref({ view: 'hari', date: data.date, teamId: null }, todayInJakarta());
		redirect(303, `${href}&tersimpan=1`);
	}
};
