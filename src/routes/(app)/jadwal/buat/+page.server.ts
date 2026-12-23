import { fail, redirect } from '@sveltejs/kit';
import { todayInJakarta } from '#lib/format.ts';
import { parseScheduleQuery, scheduleHref } from '#lib/schedule.ts';
import { requireAdminClub } from '#lib/server/guard.ts';
import { createSession, getCoachOptions, getTeamOptions } from '#lib/server/jadwal.ts';
import { readSessionValues } from '#lib/session-form.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, url }) => {
	const { db, club } = await requireAdminClub(locals);
	const [teams, coaches] = await Promise.all([
		getTeamOptions(db, club.id),
		getCoachOptions(db, club.id)
	]);
	const today = todayInJakarta();
	const query = parseScheduleQuery(url.searchParams, today);
	const team = teams.find((t) => t.id === query.teamId);
	return {
		teams,
		coaches,
		cancelHref: scheduleHref({ ...query, teamId: team?.id ?? null }, today),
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
		const { db, club } = await requireAdminClub(locals);
		const values = readSessionValues(await request.formData());
		const { errors } = await createSession(db, club.id, locals.userId, values);
		if (errors) return fail(400, { values, errors });

		const href = scheduleHref({ view: 'hari', date: values.date, teamId: null }, todayInJakarta());
		redirect(303, `${href}&tersimpan=1`);
	}
};
