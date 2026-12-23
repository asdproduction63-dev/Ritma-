import { timeInJakarta, todayInJakarta } from '#lib/format.ts';
import { parseScheduleQuery, scheduleDates } from '#lib/schedule.ts';
import { withForcedState } from '#lib/server/forced-state.ts';
import { requireAdminClub } from '#lib/server/guard.ts';
import { getTeamOptions, listSessions } from '#lib/server/jadwal.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, url }) => {
	const { db, club } = await requireAdminClub(locals);
	const today = todayInJakarta();
	const parsed = parseScheduleQuery(url.searchParams, today);
	const teams = await getTeamOptions(db, club.id);
	const query = {
		...parsed,
		teamId: teams.some((t) => t.id === parsed.teamId) ? parsed.teamId : null
	};
	const dates = scheduleDates(query);
	const sessions = withForcedState(url, [], () =>
		listSessions(db, club.id, { from: dates[0], to: dates[dates.length - 1], teamId: query.teamId })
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
