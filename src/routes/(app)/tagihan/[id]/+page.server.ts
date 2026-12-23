import { error, fail } from '@sveltejs/kit';
import { remaining } from '#lib/billing.ts';
import { todayInJakarta } from '#lib/format.ts';
import { readPayment, readProof, validatePayment } from '#lib/payment-form.ts';
import { mockInvoice, mockRecordPayment } from '#lib/server/billing-mock.ts';
import { requireAdminClub } from '#lib/server/guard.ts';
import type { Actions, PageServerLoad } from './$types';

function findInvoice(id: string, today: string) {
	const invoice = mockInvoice(id, today);
	if (!invoice) error(404, 'Tagihan ini tidak ditemukan.');
	return invoice;
}

export const load: PageServerLoad = async ({ locals, params }) => {
	await requireAdminClub(locals);
	const today = todayInJakarta();
	return { today, invoice: findInvoice(params.id, today) };
};

export const actions: Actions = {
	default: async ({ locals, params, request }) => {
		await requireAdminClub(locals);
		const today = todayInJakarta();
		const invoice = findInvoice(params.id, today);
		if (invoice.status === 'lunas') error(400, 'Tagihan ini sudah lunas.');

		const form = await request.formData();
		const values = readPayment(form);
		const { data, errors } = validatePayment(values, readProof(form), {
			remaining: remaining(invoice),
			today
		});
		if (!data) return fail(400, { values, errors });

		mockRecordPayment(params.id, data, today);
		return { recorded: data.amount };
	}
};
