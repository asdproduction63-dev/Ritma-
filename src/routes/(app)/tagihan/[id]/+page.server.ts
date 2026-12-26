import { error, fail } from '@sveltejs/kit';
import { todayInJakarta } from '#lib/format.ts';
import { readPayment } from '#lib/payment-form.ts';
import { getInvoicePayments } from '#lib/server/arsip.ts';
import { requireAdminClub } from '#lib/server/guard.ts';
import { getInvoice, recordPayment } from '#lib/server/tagihan.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, params }) => {
	const { db, club } = await requireAdminClub(locals);
	const invoice = await getInvoice(db, club.id, params.id);
	if (!invoice) error(404, 'Tagihan ini tidak ditemukan.');
	return {
		today: todayInJakarta(),
		invoice,
		payments: await getInvoicePayments(db, club.id, invoice.id)
	};
};

export const actions: Actions = {
	default: async ({ locals, params, request }) => {
		const { db, club } = await requireAdminClub(locals);
		const values = readPayment(await request.formData());
		const result = await recordPayment(
			db,
			club.id,
			locals.userId,
			params.id,
			values,
			todayInJakarta()
		);
		if (!result) error(404, 'Tagihan ini tidak ditemukan.');
		if (result.errors) return fail(400, { values, errors: result.errors });
		return { recorded: result.recorded };
	}
};
