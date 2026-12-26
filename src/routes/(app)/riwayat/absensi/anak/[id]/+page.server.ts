import { error } from '@sveltejs/kit';
import { parseArchiveQuery } from '#lib/archive.ts';
import { todayInJakarta } from '#lib/format.ts';
import { getAthleteAttendance } from '#lib/server/arsip.ts';
import { requireAdminClub } from '#lib/server/guard.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, params, url }) => {
	const { db, club } = await requireAdminClub(locals);
	const history = await getAthleteAttendance(db, club.id, params.id);
	if (!history) error(404, 'Anak ini tidak ditemukan.');
	const today = todayInJakarta();
	const years = [...new Set(history.sessions.map((s) => Number(s.date.slice(0, 4))))];
	const { year } = parseArchiveQuery(url.searchParams, { years, teams: [], athletes: [] }, today);
	return {
		today,
		years,
		year,
		athlete: history.athlete,
		sessions: history.sessions.filter((s) => s.date.startsWith(`${year}-`))
	};
};
