import { error, json } from '@sveltejs/kit';
import type { Database } from '#lib/server/db/types.ts';
import { requireClubAdmin } from '#lib/server/guard.ts';
import { changeInvoiceAmount, getInvoice } from '#lib/server/tagihan.ts';
import type { RequestHandler } from './$types';

async function findInvoice(db: Database, clubId: string, invoiceId: string) {
	const invoice = await getInvoice(db, clubId, invoiceId);
	if (!invoice) error(404, 'Tagihan ini tidak ditemukan.');
	return invoice;
}

export const GET: RequestHandler = async ({ locals, params }) => {
	const db = await requireClubAdmin(locals, params.clubId);
	return json(await findInvoice(db, params.clubId, params.invoiceId));
};

/** Mengubah nominal satu tagihan: `{ "amount": 150000 }` atau `{ "amount": "150.000" }`. */
export const PATCH: RequestHandler = async ({ locals, params, request }) => {
	const db = await requireClubAdmin(locals, params.clubId);
	await findInvoice(db, params.clubId, params.invoiceId);
	const body = await request.json().catch(() => error(400, 'Isi permintaan harus JSON.'));
	const message = await changeInvoiceAmount(
		db,
		params.clubId,
		params.invoiceId,
		String(body?.amount ?? '')
	);
	if (message) return json({ message, errors: { amount: message } }, { status: 400 });
	return json(await findInvoice(db, params.clubId, params.invoiceId));
};
