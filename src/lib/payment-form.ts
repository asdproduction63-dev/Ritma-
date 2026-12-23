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
export const paymentFields = ['amount', 'paidAt', 'method', 'proof', 'note'] as const;
export type PaymentErrors = Partial<Record<(typeof paymentFields)[number], string>>;

export const proofTypes = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];
export const MAX_PROOF_BYTES = 5 * 1024 * 1024;

export function proofError(file: Pick<File, 'size' | 'type'> | null): string | undefined {
	if (!file) return;
	if (!proofTypes.includes(file.type)) return 'Bukti harus berupa foto (JPG, PNG, WebP) atau PDF.';
	if (file.size > MAX_PROOF_BYTES) return 'Ukuran bukti paling besar 5 MB.';
}

/** Browser mengirim berkas kosong tanpa nama bila tidak ada yang dipilih. */
export function readProof(form: FormData): File | null {
	const file = form.get('proof');
	return file instanceof File && file.size > 0 ? file : null;
}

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

export function validatePayment(
	values: PaymentValues,
	proof: Pick<File, 'size' | 'type'> | null,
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
	const badProof = proofError(proof);
	if (badProof) errors.proof = badProof;
	if (note.length > 500) errors.note = 'Catatan paling panjang 500 huruf.';

	if (Object.keys(errors).length > 0 || amount === null || !method) return { data: null, errors };
	return { data: { amount, paidAt: values.paidAt, method, note: note || null }, errors: null };
}
