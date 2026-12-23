import {
	billingTotals,
	inView,
	periodKey,
	statusFor,
	type BillingList,
	type BillingQuery,
	type Invoice
} from '../billing.ts';
import { addDays } from '../format.ts';
import type { NewInvoice } from '../invoice-form.ts';
import type { NewPayment } from '../payment-form.ts';

// TODO: ganti dengan kueri database yang disaring club_id saat task backend dikerjakan.

const teams = [
	{ id: 'u10', name: 'U-10 Futsal', size: 14, fee: 150_000 },
	{ id: 'u13', name: 'U-13 Futsal', size: 16, fee: 150_000 },
	{ id: 'basket', name: 'Senior Basket', size: 12, fee: 200_000 }
];

export const mockAthletes = teams.flatMap((team) =>
	Array.from({ length: team.size }, (_, i) => ({
		id: `${team.id}-${i + 1}`,
		name: `Anak Contoh ${team.name} ${i + 1}`,
		teamId: team.id,
		teamName: team.name,
		fee: team.fee
	}))
);

function sampleInvoices(today: string): Invoice[] {
	const thisMonth = today.slice(0, 7);
	const lastMonth = addDays(`${thisMonth}-01`, -1).slice(0, 7);
	return [lastMonth, thisMonth].flatMap((period) =>
		mockAthletes.map((athlete, i) => {
			const unpaid = period === thisMonth ? i % 3 === 0 : i % 11 === 0;
			const partial = period === thisMonth && i % 5 === 1;
			const paidAmount = unpaid ? 0 : partial ? 50_000 : athlete.fee;
			const [periodYear, periodMonth] = period.split('-').map(Number);
			return {
				id: `${period}-${athlete.id}`,
				athleteId: athlete.id,
				athleteName: athlete.name,
				teamId: athlete.teamId,
				teamName: athlete.teamName,
				periodMonth,
				periodYear,
				amount: athlete.fee,
				paidAmount,
				dueDate: `${period}-${athlete.teamId === 'basket' ? '28' : '10'}`,
				status: statusFor(athlete.fee, paidAmount),
				note: null
			};
		})
	);
}

// Disimpan di globalThis supaya perubahan bertahan saat HMR. Hilang saat server dimatikan.
const store = globalThis as typeof globalThis & { ritmaMockInvoices?: Invoice[] };
export const mockInvoices = (today: string) => (store.ritmaMockInvoices ??= sampleInvoices(today));

export const mockPeriods = (today: string) =>
	[...new Set(mockInvoices(today).map(periodKey))].sort().reverse();

export function mockBilling(query: BillingQuery, today: string): BillingList {
	const scope = mockInvoices(today).filter(
		(i) =>
			(query.month === null || periodKey(i) === query.month) &&
			(query.teamId === null || i.teamId === query.teamId)
	);
	return {
		invoices: scope
			.filter((i) => inView(i, query.view, today))
			.sort(
				(a, b) =>
					Number(a.status === 'lunas') - Number(b.status === 'lunas') ||
					a.dueDate.localeCompare(b.dueDate) ||
					a.athleteName.localeCompare(b.athleteName, 'id', { numeric: true })
			),
		totals: billingTotals(scope, today)
	};
}

/** Id anak yang sudah punya tagihan, per bulan (YYYY-MM). */
export function mockBilledAthletes(today: string) {
	const billed: Record<string, string[]> = {};
	for (const invoice of mockInvoices(today)) {
		(billed[periodKey(invoice)] ??= []).push(invoice.athleteId);
	}
	return billed;
}

export function mockCreateInvoices(items: NewInvoice[], today: string) {
	for (const item of items) {
		const athlete = mockAthletes.find((a) => a.id === item.athleteId);
		if (!athlete) continue;
		mockInvoices(today).push({
			...item,
			id: crypto.randomUUID(),
			athleteName: athlete.name,
			teamId: athlete.teamId,
			teamName: athlete.teamName,
			paidAmount: 0,
			status: 'belum_bayar',
			note: null
		});
	}
}

export const mockInvoice = (id: string, today: string) =>
	mockInvoices(today).find((i) => i.id === id) ?? null;

/** Bukti belum disimpan: penyimpanan berkas dikerjakan di task backend. */
export function mockRecordPayment(id: string, payment: NewPayment, today: string) {
	const invoice = mockInvoice(id, today);
	if (!invoice) return;
	invoice.paidAmount += payment.amount;
	invoice.status = statusFor(invoice.amount, invoice.paidAmount);
}
