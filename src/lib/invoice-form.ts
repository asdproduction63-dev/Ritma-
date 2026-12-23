import { isIsoDate, rupiah } from './format.ts';

export interface BillableAthlete {
	id: string;
	name: string;
	teamId: string | null;
	teamName: string | null;
}

export interface NewInvoice {
	athleteId: string;
	periodMonth: number;
	periodYear: number;
	amount: number;
	dueDate: string;
}

export interface InvoiceDraft {
	/** YYYY-MM */
	period: string;
	/** Kosong berarti semua anak aktif. */
	teamId: string;
	defaultAmount: string;
	dueDate: string;
	/** Nominal khusus per anak. Kosong berarti memakai nominal umum. */
	amounts: Record<string, string>;
	selected: string[];
}

export interface InvoiceDraftErrors {
	period?: string;
	defaultAmount?: string;
	dueDate?: string;
	selected?: string;
	amounts: Record<string, string>;
}

export const MAX_AMOUNT = 100_000_000;

/** Menerima "150000", "150.000", dan "Rp150.000". Selain itu null. */
export function parseRupiah(text: string): number | null {
	const cleaned = text.trim().replace(/^rp\.?\s*/i, '');
	if (!/^(\d+|\d{1,3}(\.\d{3})+)$/.test(cleaned)) return null;
	return Number(cleaned.replaceAll('.', ''));
}

export function amountError(text: string): string | undefined {
	const value = parseRupiah(text);
	if (value === null) return 'Isi nominal dengan angka, misalnya 150.000.';
	if (value < 1) return 'Nominal harus lebih dari nol.';
	if (value > MAX_AMOUNT) return `Nominal paling besar ${rupiah(MAX_AMOUNT)}.`;
}

/** Anak yang bisa ditagih: sesuai kelompok dan belum punya tagihan di bulan itu. */
export function billableFor(
	athletes: BillableAthlete[],
	alreadyBilled: string[],
	teamId: string
): { open: BillableAthlete[]; skipped: BillableAthlete[] } {
	const inTeam = athletes.filter((a) => teamId === '' || a.teamId === teamId);
	return {
		open: inTeam.filter((a) => !alreadyBilled.includes(a.id)),
		skipped: inTeam.filter((a) => alreadyBilled.includes(a.id))
	};
}

export function buildInvoices(
	draft: InvoiceDraft,
	open: BillableAthlete[]
): { invoices: NewInvoice[]; errors: null } | { invoices: null; errors: InvoiceDraftErrors } {
	const errors: InvoiceDraftErrors = { amounts: {} };
	const chosen = open.filter((a) => draft.selected.includes(a.id));

	if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(draft.period)) errors.period = 'Pilih bulan tagihan.';
	if (!isIsoDate(draft.dueDate)) errors.dueDate = 'Pilih tanggal jatuh tempo.';
	if (chosen.length === 0) errors.selected = 'Pilih minimal satu anak.';
	const usesDefault = chosen.length === 0 || chosen.some((a) => !draft.amounts[a.id]?.trim());
	if (usesDefault || draft.defaultAmount.trim()) {
		errors.defaultAmount = amountError(draft.defaultAmount);
	}
	for (const { id } of chosen) {
		const own = draft.amounts[id]?.trim();
		const error = own ? amountError(own) : undefined;
		if (error) errors.amounts[id] = error;
	}

	const failed =
		errors.period ?? errors.dueDate ?? errors.selected ?? errors.defaultAmount;
	if (failed || Object.keys(errors.amounts).length > 0) return { invoices: null, errors };

	const [periodYear, periodMonth] = draft.period.split('-').map(Number);
	return {
		errors: null,
		invoices: chosen.map(({ id }) => ({
			athleteId: id,
			periodMonth,
			periodYear,
			amount: parseRupiah(draft.amounts[id]?.trim() || draft.defaultAmount) ?? 0,
			dueDate: draft.dueDate
		}))
	};
}

export function readInvoiceDraft(form: FormData): InvoiceDraft {
	const read = (name: string) => {
		const value = form.get(name);
		return typeof value === 'string' ? value : '';
	};
	const amounts: Record<string, string> = {};
	for (const [key, value] of form) {
		if (key.startsWith('nominal-') && typeof value === 'string') {
			amounts[key.slice('nominal-'.length)] = value;
		}
	}
	return {
		period: read('period'),
		teamId: read('teamId'),
		defaultAmount: read('defaultAmount'),
		dueDate: read('dueDate'),
		amounts,
		selected: form.getAll('anak').filter((v): v is string => typeof v === 'string')
	};
}

/** Bulan yang bisa ditagih: bulan lalu sampai tiga bulan ke depan. */
export function invoicePeriods(today: string) {
	const [year, month] = today.split('-').map(Number);
	return Array.from({ length: 5 }, (_, i) =>
		new Date(Date.UTC(year, month - 2 + i, 1)).toISOString().slice(0, 7)
	);
}

/** Isi JSON dari API. `selected` yang tidak dikirim menjadi null. */
export function invoiceDraftFromJson(body: unknown) {
	const source = (typeof body === 'object' && body !== null ? body : {}) as Record<string, unknown>;
	const text = (value: unknown) =>
		typeof value === 'string' || typeof value === 'number' ? String(value) : '';
	return {
		period: text(source.period),
		teamId: text(source.teamId),
		defaultAmount: text(source.defaultAmount),
		dueDate: text(source.dueDate),
		amounts: Object.fromEntries(
			Object.entries(source.amounts ?? {}).map(([id, amount]) => [id, text(amount)])
		),
		selected:
			source.selected === undefined
				? null
				: (Array.isArray(source.selected) ? source.selected : []).map(text)
	};
}
