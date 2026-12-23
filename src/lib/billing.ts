export type InvoiceStatus = 'belum_bayar' | 'sebagian' | 'lunas';

/** Kontrak data halaman Tagihan. Uang dalam rupiah, tanggal YYYY-MM-DD. */
export interface Invoice {
	id: string;
	athleteId: string;
	athleteName: string;
	teamId: string | null;
	teamName: string | null;
	periodMonth: number;
	periodYear: number;
	amount: number;
	paidAmount: number;
	dueDate: string;
	status: InvoiceStatus;
	note: string | null;
}

export interface BillingTotals {
	billed: number;
	paid: number;
	lateCount: number;
	lateAmount: number;
}

export interface BillingList {
	invoices: Invoice[];
	/** Dihitung dari semua status pada bulan dan kelompok yang dipilih. */
	totals: BillingTotals;
}

export const invoiceStatusLabel: Record<InvoiceStatus, string> = {
	belum_bayar: 'Belum bayar',
	sebagian: 'Bayar sebagian',
	lunas: 'Lunas'
};

export const statusFor = (amount: number, paidAmount: number): InvoiceStatus =>
	paidAmount >= amount ? 'lunas' : paidAmount > 0 ? 'sebagian' : 'belum_bayar';

export const remaining = (i: Pick<Invoice, 'amount' | 'paidAmount'>) =>
	Math.max(0, i.amount - i.paidAmount);

export const isLate = (i: Pick<Invoice, 'status' | 'dueDate'>, today: string) =>
	i.status !== 'lunas' && i.dueDate < today;

export function billingTotals(invoices: Invoice[], today: string): BillingTotals {
	const late = invoices.filter((i) => isLate(i, today));
	return {
		billed: invoices.reduce((sum, i) => sum + i.amount, 0),
		paid: invoices.reduce((sum, i) => sum + i.paidAmount, 0),
		lateCount: late.length,
		lateAmount: late.reduce((sum, i) => sum + remaining(i), 0)
	};
}

export const billingViews = [
	{ id: 'belum', label: 'Belum lunas' },
	{ id: 'terlambat', label: 'Terlambat' },
	{ id: 'sebagian', label: 'Bayar sebagian' },
	{ id: 'lunas', label: 'Lunas' },
	{ id: 'semua', label: 'Semua status' }
] as const;

export interface BillingQuery {
	view: (typeof billingViews)[number]['id'];
	/** YYYY-MM, null berarti semua bulan. */
	month: string | null;
	teamId: string | null;
}

export function parseBillingQuery(params: URLSearchParams): BillingQuery {
	const month = params.get('bulan') ?? '';
	return {
		view: billingViews.find((v) => v.id === params.get('status'))?.id ?? 'belum',
		month: /^\d{4}-(0[1-9]|1[0-2])$/.test(month) ? month : null,
		teamId: params.get('kelompok') || null
	};
}

export function billingHref({ view, month, teamId }: BillingQuery) {
	const params = new URLSearchParams();
	if (view !== 'belum') params.set('status', view);
	if (month) params.set('bulan', month);
	if (teamId) params.set('kelompok', teamId);
	return params.size > 0 ? `/tagihan?${params}` : '/tagihan';
}

export const periodKey = (i: Pick<Invoice, 'periodMonth' | 'periodYear'>) =>
	`${i.periodYear}-${String(i.periodMonth).padStart(2, '0')}`;

export function inView(i: Invoice, view: BillingQuery['view'], today: string) {
	if (view === 'semua') return true;
	if (view === 'terlambat') return isLate(i, today);
	if (view === 'belum') return i.status !== 'lunas';
	return i.status === view;
}
