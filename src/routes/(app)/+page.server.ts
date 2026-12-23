import type { DashboardSummary } from '#lib/dashboard.ts';
import { todayInJakarta } from '#lib/format.ts';
import { withForcedState } from '#lib/server/forced-state.ts';
import { getSetup } from '#lib/server/anggota.ts';
import { requireAdminClub } from '#lib/server/guard.ts';
import { getDashboardSummary } from '#lib/server/ringkasan.ts';
import type { PageServerLoad } from './$types';

const emptySummary: DashboardSummary = {
	todaySessions: [],
	recentAttendance: [],
	unpaidInvoices: [],
	activeTeams: []
};

export const load: PageServerLoad = async ({ locals, url }) => {
	const { db, club } = await requireAdminClub(locals);
	const today = todayInJakarta();
	const summary = withForcedState(url, emptySummary, () => getDashboardSummary(db, club.id, today));
	// Mencegah unhandled rejection sebelum SvelteKit mengalirkan promise ini ke halaman.
	summary.catch(() => {});
	return { today, summary, setup: await getSetup(db, club.id) };
};
