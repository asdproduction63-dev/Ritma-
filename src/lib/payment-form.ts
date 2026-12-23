import { isIsoDate, rupiah } from './format.ts';
import { amountError, parseRupiah } from './invoice-form.ts';

export const paymentMethods = [
	{ id: 'tunai', label: 'Tunai' },
	{ id: 'transfer', label: 'Transfer' }
] as const;

export type PaymentMethod = (typeof paymentMethods)[number]['id'];

export interface NewPayment {
	amount: number;
	paidAt: string;
	method: PaymentMethod;
	note: string | null;
}

export interface PaymentValues {
	amount: string;
	paidAt: string;
	method: string;
	note: string;
}

/** Urutan sama dengan urutan kolom di layar, dipakai untuk memfokuskan kesalahan pertama. */
export const paymentFields = ['amount', 'paidAt', 'method', 'note'] as const;
export type PaymentErrors = Partial<Record<(typeof paymentFields)[number], string>>;

export function readPayment(form: FormData): PaymentValues {
	const read = (name: string) => {
		const value = form.get(name);
		return typeof value === 'string' ? value : '';
	};
	return {
		amount: read('amount'),
		paidAt: read('paidAt'),
		method: read('method'),
		note: read('note')
	};
}

/** Isi JSON dari API. Nominal boleh angka atau teks. */
export function paymentFromJson(body: unknown): PaymentValues {
	const source = (typeof body === 'object' && body !== null ? body : {}) as Record<string, unknown>;
	const text = (value: unknown) =>
		typeof value === 'string' || typeof value === 'number' ? String(value) : '';
	return {
		amount: text(source.amount),
		paidAt: text(source.paidAt),
		method: text(source.method),
		note: text(source.note)
	};
}

export function validatePayment(
	values: PaymentValues,
	{ remaining, today }: { remaining: number; today: string }
): { data: NewPayment; errors: null } | { data: null; errors: PaymentErrors } {
	const errors: PaymentErrors = {};
	const amount = parseRupiah(values.amount);
	const method = paymentMethods.find((m) => m.id === values.method)?.id;
	const note = values.note.trim();

	const badAmount = amountError(values.amount);
	if (badAmount) errors.amount = badAmount;
	else if (amount !== null && amount > remaining) {
		errors.amount = `Melebihi sisa tagihan, yaitu ${rupiah(remaining)}.`;
	}
	if (!isIsoDate(values.paidAt)) errors.paidAt = 'Pilih tanggal pembayaran.';
	else if (values.paidAt > today) errors.paidAt = 'Tanggal pembayaran tidak boleh setelah hari ini.';
	if (!method) errors.method = 'Pilih cara bayar.';
	if (note.length > 500) errors.note = 'Catatan paling panjang 500 huruf.';

	if (Object.keys(errors).length > 0 || amount === null || !method) return { data: null, errors };
	return { data: { amount, paidAt: values.paidAt, method, note: note || null }, errors: null };
}
