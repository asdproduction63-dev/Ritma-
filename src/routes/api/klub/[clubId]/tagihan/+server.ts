import { error, json } from '@sveltejs/kit';
import { parseBillingQuery } from '#lib/billing.ts';
import { todayInJakarta } from '#lib/format.ts';
import { invoiceDraftFromJson } from '#lib/invoice-form.ts';
import { requireClubAdmin } from '#lib/server/guard.ts';
import { generateInvoices, listInvoices } from '#lib/server/tagihan.ts';
import type { RequestHandler } from './$types';

/** `?status=belum|terlambat|sebagian|lunas|semua&bulan=YYYY-MM&kelompok=id`. Bawaannya `belum`. */
export const GET: RequestHandler = async ({ locals, params, url }) => {
	const db = await requireClubAdmin(locals, params.clubId);
	const query = parseBillingQuery(url.searchParams);
	return json(await listInvoices(db, params.clubId, query, todayInJakarta()));
};

/**
 * Membuat tagihan satu bulan sekaligus. Tanpa `selected`, semua anak yang belum ditagih ikut.
 * Nominal boleh angka (150000) atau teks ("150.000").
 */
export const POST: RequestHandler = async ({ locals, params, request }) => {
	const db = await requireClubAdmin(locals, params.clubId);
	const body: unknown = await request.json().catch(() => error(400, 'Isi permintaan harus JSON.'));
	const draft = invoiceDraftFromJson(body);
	const { created, errors } = await generateInvoices(db, params.clubId, draft, todayInJakarta());
	if (errors) return json({ message: 'Ada isian yang perlu diperbaiki.', errors }, { status: 400 });
	return json({ created }, { status: 201 });
};
