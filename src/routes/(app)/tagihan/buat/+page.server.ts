import { fail, redirect } from '@sveltejs/kit';
import { billingHref, parseBillingQuery } from '#lib/billing.ts';
import { todayInJakarta } from '#lib/format.ts';
import { billableFor, buildInvoices, readInvoiceDraft } from '#lib/invoice-form.ts';
import {
	mockAthletes,
	mockBilledAthletes,
	mockCreateInvoices
} from '#lib/server/billing-mock.ts';
import { requireAdminClub } from '#lib/server/guard.ts';
import { mockTeams } from '#lib/server/schedule-mock.ts';
import type { Actions, PageServerLoad } from './$types';

/** Bulan lalu sampai tiga bulan ke depan. */
function periodOptions(today: string) {
	const [year, month] = today.split('-').map(Number);
	return Array.from({ length: 5 }, (_, i) =>
		new Date(Date.UTC(year, month - 2 + i, 1)).toISOString().slice(0, 7)
	);
}

export const load: PageServerLoad = async ({ locals, url }) => {
	await requireAdminClub(locals);
	const today = todayInJakarta();
	const query = parseBillingQuery(url.searchParams);
	const teamId = mockTeams.some((t) => t.id === query.teamId) ? (query.teamId ?? '') : '';
	const billed = mockBilledAthletes(today);
	const periods = periodOptions(today);
	const thisMonth = today.slice(0, 7);
	const hasOpen = (p: string) => billableFor(mockAthletes, billed[p] ?? [], teamId).open.length > 0;
	return {
		today,
		teams: mockTeams,
		athletes: mockAthletes.map(({ id, name, teamId, teamName }) => ({ id, name, teamId, teamName })),
		billed,
		periods,
		// Bulan yang diminta, atau bulan terdekat yang masih punya anak belum ditagih.
		initialPeriod:
			periods.find((p) => p === query.month) ??
			periods.find((p) => p >= thisMonth && hasOpen(p)) ??
			thisMonth,
		initialTeamId: teamId
	};
};

export const actions: Actions = {
	default: async ({ locals, request }) => {
		await requireAdminClub(locals);
		const today = todayInJakarta();
		const draft = readInvoiceDraft(await request.formData());
		const billed = mockBilledAthletes(today)[draft.period] ?? [];
		const { open } = billableFor(mockAthletes, billed, draft.teamId);
		const { invoices, errors } = buildInvoices(draft, open);
		if (!invoices) return fail(400, { draft, errors });

		mockCreateInvoices(invoices, today);
		const href = billingHref({
			view: 'belum',
			month: draft.period,
			teamId: draft.teamId || null
		});
		redirect(303, `${href}&dibuat=${invoices.length}`);
	}
};
