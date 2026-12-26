import { and, eq, inArray, sql } from 'drizzle-orm';
import {
	billingTotals,
	inView,
	remaining,
	statusFor,
	type BillingList,
	type BillingQuery,
	type Invoice
} from '../billing.ts';
import { rupiah } from '../format.ts';
import {
	amountError,
	billableFor,
	buildInvoices,
	invoicePeriods,
	parseRupiah,
	type BillableAthlete,
	type InvoiceDraft,
	type InvoiceDraftErrors
} from '../invoice-form.ts';
import { validatePayment, type PaymentErrors, type PaymentValues } from '../payment-form.ts';
import { athletes, invoices, payments, teams } from './db/schema.ts';
import type { Database } from './db/types.ts';

const byName = (a: { name: string }, b: { name: string }) =>
	a.name.localeCompare(b.name, 'id', { numeric: true });

const period = sql<string>`${invoices.periodYear} || '-' || lpad(${invoices.periodMonth}::text, 2, '0')`;

export async function getBillableAthletes(
	db: Database,
	clubId: string
): Promise<BillableAthlete[]> {
	const rows = await db
		.select({
			id: athletes.id,
			name: athletes.fullName,
			teamId: athletes.teamId,
			teamName: teams.name
		})
		.from(athletes)
		.leftJoin(teams, eq(teams.id, athletes.teamId))
		.where(and(eq(athletes.clubId, clubId), eq(athletes.status, 'aktif')));
	return rows.sort(byName);
}

/** Id anak yang sudah punya tagihan, per bulan (YYYY-MM). */
export async function getBilledAthletes(db: Database, clubId: string, periods: string[]) {
	const rows = await db
		.select({ athleteId: invoices.athleteId, period: period.as('period') })
		.from(invoices)
		.where(and(eq(invoices.clubId, clubId), inArray(period, periods)));
	const billed: Record<string, string[]> = {};
	for (const row of rows) (billed[row.period] ??= []).push(row.athleteId);
	return billed;
}

/** `selected` null berarti semua anak yang belum ditagih. */
export type GenerateDraft = Omit<InvoiceDraft, 'selected'> & { selected: string[] | null };

export async function generateInvoices(
	db: Database,
	clubId: string,
	draft: GenerateDraft,
	today: string
): Promise<{ created: number; errors: null } | { created: 0; errors: InvoiceDraftErrors }> {
	const [active, billed] = await Promise.all([
		getBillableAthletes(db, clubId),
		getBilledAthletes(db, clubId, [draft.period])
	]);
	const { open } = billableFor(active, billed[draft.period] ?? [], draft.teamId);
	const selected = draft.selected ?? open.map((a) => a.id);
	const { invoices: rows, errors } = buildInvoices({ ...draft, selected }, open);
	if (!rows) return { created: 0, errors };
	if (!invoicePeriods(today).includes(draft.period)) {
		const message = 'Tagihan hanya bisa dibuat untuk bulan lalu sampai tiga bulan ke depan.';
		return { created: 0, errors: { period: message, amounts: {} } };
	}

	// Bila pengurus lain baru saja menagih anak yang sama, anak itu dilewati, bukan ditagih dua kali.
	const saved = await db
		.insert(invoices)
		.values(rows.map((row) => ({ ...row, clubId })))
		.onConflictDoNothing()
		.returning({ id: invoices.id });
	if (saved.length === 0) {
		const message = 'Anak yang dipilih baru saja ditagih oleh pengurus lain.';
		return { created: 0, errors: { selected: message, amounts: {} } };
	}
	return { created: saved.length, errors: null };
}

export const selectInvoices = (db: Database) =>
	db
		.select({
			id: invoices.id,
			athleteId: invoices.athleteId,
			athleteName: athletes.fullName,
			teamId: athletes.teamId,
			teamName: teams.name,
			periodMonth: invoices.periodMonth,
			periodYear: invoices.periodYear,
			amount: invoices.amount,
			paidAmount: invoices.paidAmount,
			dueDate: invoices.dueDate,
			status: invoices.status,
			note: invoices.note
		})
		.from(invoices)
		.innerJoin(athletes, eq(athletes.id, invoices.athleteId))
		.leftJoin(teams, eq(teams.id, athletes.teamId));

export async function getInvoice(
	db: Database,
	clubId: string,
	invoiceId: string
): Promise<Invoice | undefined> {
	const [invoice] = await selectInvoices(db)
		.where(and(eq(invoices.clubId, clubId), eq(invoices.id, invoiceId)))
		.limit(1);
	return invoice;
}

/** Dikunci sampai transaksi selesai, supaya dua perubahan bersamaan tidak memakai angka yang lama. */
async function lockInvoice(tx: Database, clubId: string, invoiceId: string) {
	const [invoice] = await tx
		.select({ amount: invoices.amount, paidAmount: invoices.paidAmount })
		.from(invoices)
		.where(and(eq(invoices.clubId, clubId), eq(invoices.id, invoiceId)))
		.for('update');
	return invoice;
}

/** Mengembalikan pesan kesalahan, atau null bila tersimpan. Status ikut menyesuaikan nominal baru. */
export async function changeInvoiceAmount(
	db: Database,
	clubId: string,
	invoiceId: string,
	text: string
): Promise<string | null> {
	const invalid = amountError(text);
	const amount = parseRupiah(text);
	if (invalid || amount === null) return invalid ?? 'Nominal tidak terbaca.';

	return db.transaction(async (tx) => {
		const invoice = await lockInvoice(tx, clubId, invoiceId);
		if (!invoice) return 'Tagihan ini tidak ditemukan.';
		if (amount < invoice.paidAmount) {
			return `Nominal tidak boleh kurang dari yang sudah dibayar, yaitu ${rupiah(invoice.paidAmount)}.`;
		}
		await tx
			.update(invoices)
			.set({ amount, status: statusFor(amount, invoice.paidAmount) })
			.where(eq(invoices.id, invoiceId));
		return null;
	});
}

export type RecordPaymentResult =
	| { recorded: number; errors: null }
	| { recorded: null; errors: PaymentErrors };

/** Undefined berarti tagihannya tidak ada di klub ini. */
export async function recordPayment(
	db: Database,
	clubId: string,
	userId: string | null,
	invoiceId: string,
	values: PaymentValues,
	today: string
): Promise<RecordPaymentResult | undefined> {
	return db.transaction(async (tx) => {
		const invoice = await lockInvoice(tx, clubId, invoiceId);
		if (!invoice) return undefined;
		const left = remaining(invoice);
		if (left === 0) return { recorded: null, errors: { amount: 'Tagihan ini sudah lunas.' } };

		const { data, errors } = validatePayment(values, { remaining: left, today });
		if (!data) return { recorded: null, errors };

		await tx.insert(payments).values({ ...data, invoiceId, recordedBy: userId });
		const [{ paidAmount }] = await tx
			.select({ paidAmount: sql<number>`sum(${payments.amount})::int` })
			.from(payments)
			.where(eq(payments.invoiceId, invoiceId));
		await tx
			.update(invoices)
			.set({ paidAmount, status: statusFor(invoice.amount, paidAmount) })
			.where(eq(invoices.id, invoiceId));
		return { recorded: data.amount, errors: null };
	});
}

/** Bulan yang punya tagihan, terbaru lebih dulu. */
export async function getInvoicePeriods(db: Database, clubId: string): Promise<string[]> {
	const rows = await db
		.selectDistinct({ period: period.as('period') })
		.from(invoices)
		.where(eq(invoices.clubId, clubId));
	return rows.map((r) => r.period).sort().reverse();
}

/** Anak nonaktif tetap disertakan karena tunggakannya masih harus ditagih. */
export async function listInvoices(
	db: Database,
	clubId: string,
	{ view, month, teamId }: BillingQuery,
	today: string
): Promise<BillingList> {
	const scope: Invoice[] = await selectInvoices(db).where(
		and(
			eq(invoices.clubId, clubId),
			month ? eq(period, month) : undefined,
			teamId ? eq(athletes.teamId, teamId) : undefined
		)
	);
	return {
		invoices: scope
			.filter((i) => inView(i, view, today))
			.sort(
				(a, b) =>
					Number(a.status === 'lunas') - Number(b.status === 'lunas') ||
					a.dueDate.localeCompare(b.dueDate) ||
					a.athleteName.localeCompare(b.athleteName, 'id', { numeric: true })
			),
		totals: billingTotals(scope, today)
	};
}
