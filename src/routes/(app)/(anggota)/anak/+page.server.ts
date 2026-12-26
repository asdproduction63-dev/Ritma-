import { todayInJakarta } from '#lib/format.ts';
import { listAthletes, teamChoices } from '#lib/server/anggota.ts';
import { requireAdminClub } from '#lib/server/guard.ts';
import { readStatus } from '#lib/search.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, url }) => {
	const { db, club } = await requireAdminClub(locals);
	const [all, teams] = await Promise.all([
		listAthletes(db, club.id),
		teamChoices(db, club.id, url.searchParams.get('kelompok'))
	]);
	const asked = url.searchParams.get('kelompok') ?? '';
	const team = asked === 'tanpa' || teams.some((t) => t.id === asked) ? asked : '';
	const status = readStatus(url.searchParams.get('status'));
	return {
		today: todayInJakarta(),
		teams,
		team,
		status,
		total: all.length,
		athletes: all.filter(
			(a) =>
				(status === 'semua' || a.status === status) &&
				(team === '' || (team === 'tanpa' ? a.teamId === null : a.teamId === team))
		)
	};
};
