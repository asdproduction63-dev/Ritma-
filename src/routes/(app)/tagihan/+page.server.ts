import { billingTotals, parseBillingQuery } from '#lib/billing.ts';
import { todayInJakarta } from '#lib/format.ts';
import { withForcedState } from '#lib/server/forced-state.ts';
import { requireAdminClub } from '#lib/server/guard.ts';
import { getTeamOptions } from '#lib/server/jadwal.ts';
import { getInvoicePeriods, listInvoices } from '#lib/server/tagihan.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, url }) => {
	const { db, club } = await requireAdminClub(locals);
	const today = todayInJakarta();
	const parsed = parseBillingQuery(url.searchParams);
	const [teams, periods] = await Promise.all([
		getTeamOptions(db, club.id),
		getInvoicePeriods(db, club.id)
	]);
	const query = {
		...parsed,
		month: parsed.month && periods.includes(parsed.month) ? parsed.month : null,
		teamId: teams.some((t) => t.id === parsed.teamId) ? parsed.teamId : null
	};
	const billing = withForcedState(url, { invoices: [], totals: billingTotals([], today) }, () =>
		listInvoices(db, club.id, query, today)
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
