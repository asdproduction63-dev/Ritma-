import { error, json } from '@sveltejs/kit';
import { todayInJakarta } from '#lib/format.ts';
import { paymentFromJson } from '#lib/payment-form.ts';
import { requireClubAdmin } from '#lib/server/guard.ts';
import { getInvoice, recordPayment } from '#lib/server/tagihan.ts';
import type { RequestHandler } from './$types';

/** Mencatat satu pembayaran, lalu menjawab tagihan dengan sisa dan status terbaru. */
export const POST: RequestHandler = async ({ locals, params, request }) => {
	const { clubId, invoiceId } = params;
	const db = await requireClubAdmin(locals, clubId);
	const body: unknown = await request.json().catch(() => error(400, 'Isi permintaan harus JSON.'));
	const values = paymentFromJson(body);
	const result = await recordPayment(db, clubId, locals.userId, invoiceId, values, todayInJakarta());
	if (!result) error(404, 'Tagihan ini tidak ditemukan.');
	if (result.errors) {
		const { errors } = result;
		return json({ message: 'Ada isian yang perlu diperbaiki.', errors }, { status: 400 });
	}
	return json(await getInvoice(db, clubId, invoiceId), { status: 201 });
};
