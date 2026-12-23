import { todayInJakarta } from '#lib/format.ts';
import { listAthletes, teamChoices } from '#lib/server/anggota.ts';
import { usesLocalDatabase } from '#lib/server/db/index.ts';
import { requireAdminClub } from '#lib/server/guard.ts';
import { sampleLevel } from '#lib/server/rapor-mock.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, url }) => {
	const { db, club } = await requireAdminClub(locals);
	const [all, teams] = await Promise.all([
		listAthletes(db, club.id),
		teamChoices(db, club.id, url.searchParams.get('kelompok'))
	]);
	const today = todayInJakarta();
	const asked = url.searchParams.get('kelompok') ?? '';
	const team = asked === 'tanpa' || teams.some((t) => t.id === asked) ? asked : '';
	const status = ['nonaktif', 'semua'].find((s) => s === url.searchParams.get('status')) ?? 'aktif';
	return {
		today,
		teams,
		team,
		status,
		total: all.length,
		athletes: all
			.filter(
				(a) =>
					(status === 'semua' || a.status === status) &&
					(team === '' || (team === 'tanpa' ? a.teamId === null : a.teamId === team))
			)
			.map((a) => ({
				...a,
				currentLevel: usesLocalDatabase ? sampleLevel(a.id, today) : a.currentLevel
			}))
	};
};
