import { billingTotals, parseBillingQuery } from '#lib/billing.ts';
import { todayInJakarta } from '#lib/format.ts';
import { mockBilling, mockPeriods } from '#lib/server/billing-mock.ts';
import { withForcedState } from '#lib/server/forced-state.ts';
import { requireAdminClub } from '#lib/server/guard.ts';
import { mockTeams } from '#lib/server/schedule-mock.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, url }) => {
	await requireAdminClub(locals);
	const today = todayInJakarta();
	const parsed = parseBillingQuery(url.searchParams);
	const teams = mockTeams;
	const periods = mockPeriods(today);
	const query = {
		...parsed,
		month: parsed.month && periods.includes(parsed.month) ? parsed.month : null,
		teamId: teams.some((t) => t.id === parsed.teamId) ? parsed.teamId : null
	};
	const billing = withForcedState(url, { invoices: [], totals: billingTotals([], today) }, () =>
		mockBilling(query, today)
	);
	// Mencegah unhandled rejection sebelum SvelteKit mengalirkan promise ini ke halaman.
	billing.catch(() => {});
	const created = Number(url.searchParams.get('dibuat'));
	return {
		today,
		query,
		teams,
		periods,
		billing,
		createdCount: Number.isInteger(created) && created > 0 ? created : 0
	};
};
