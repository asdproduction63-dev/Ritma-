import { timeInJakarta, todayInJakarta } from '#lib/format.ts';
import { parseScheduleQuery, scheduleDates } from '#lib/schedule.ts';
import { withForcedState } from '#lib/server/forced-state.ts';
import { requireAdminClub } from '#lib/server/guard.ts';
import { mockSchedule, mockTeams } from '#lib/server/schedule-mock.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, url }) => {
	await requireAdminClub(locals);
	const today = todayInJakarta();
	const parsed = parseScheduleQuery(url.searchParams, today);
	const teams = mockTeams;
	const query = {
		...parsed,
		teamId: teams.some((t) => t.id === parsed.teamId) ? parsed.teamId : null
	};
	const sessions = withForcedState(url, [], () =>
		mockSchedule(scheduleDates(query), query.teamId, today)
	);
	// Mencegah unhandled rejection sebelum SvelteKit mengalirkan promise ini ke halaman.
	sessions.catch(() => {});
	return {
		today,
		now: timeInJakarta(),
		query,
		teams,
		sessions,
		justSaved: url.searchParams.has('tersimpan')
	};
};
