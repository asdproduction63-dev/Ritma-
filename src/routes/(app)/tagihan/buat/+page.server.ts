import { fail, redirect } from '@sveltejs/kit';
import { billingHref, parseBillingQuery } from '#lib/billing.ts';
import { todayInJakarta } from '#lib/format.ts';
import { billableFor, invoicePeriods, readInvoiceDraft } from '#lib/invoice-form.ts';
import { requireAdminClub } from '#lib/server/guard.ts';
import { getTeamOptions } from '#lib/server/jadwal.ts';
import { generateInvoices, getBillableAthletes, getBilledAthletes } from '#lib/server/tagihan.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, url }) => {
	const { db, club } = await requireAdminClub(locals);
	const today = todayInJakarta();
	const periods = invoicePeriods(today);
	const [teams, athletes, billed] = await Promise.all([
		getTeamOptions(db, club.id),
		getBillableAthletes(db, club.id),
		getBilledAthletes(db, club.id, periods)
	]);
	const query = parseBillingQuery(url.searchParams);
	const teamId = teams.find((t) => t.id === query.teamId)?.id ?? '';
	const thisMonth = today.slice(0, 7);
	const hasOpen = (p: string) => billableFor(athletes, billed[p] ?? [], teamId).open.length > 0;
	return {
		today,
		teams,
		athletes,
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
		const { db, club } = await requireAdminClub(locals);
		const draft = readInvoiceDraft(await request.formData());
		const { created, errors } = await generateInvoices(db, club.id, draft, todayInJakarta());
		if (errors) return fail(400, { draft, errors });

		const href = billingHref({
			view: 'belum',
			month: draft.period,
			teamId: draft.teamId || null
		});
		redirect(303, `${href}&dibuat=${created}`);
	}
};
