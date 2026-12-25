import { json } from '@sveltejs/kit';
import { remaining } from '#lib/billing.ts';
import { requireChild } from '#lib/server/guard.ts';
import { getChildInvoices } from '#lib/server/portal.ts';
import type { RequestHandler } from './$types';

/** Untuk orang tua: semua tagihan anaknya, terbaru dulu, dengan sisa dan pembayaran tiap tagihan. */
export const GET: RequestHandler = async ({ locals, params }) => {
	const { db, child } = await requireChild(locals, params.athleteId);
	const invoices = (await getChildInvoices(db, child)).map((invoice) => ({
		...invoice,
		remaining: remaining(invoice)
	}));
	return json({
		athleteId: child.id,
		remaining: invoices.reduce((sum, i) => sum + i.remaining, 0),
		invoices
	});
};
