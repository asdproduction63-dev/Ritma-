import assert from 'node:assert/strict';
import { before, test } from 'node:test';
import { and, eq } from 'drizzle-orm';
import type { BillingQuery } from '../billing.ts';
import { openLocalDatabase } from './db/local.ts';
import * as s from './db/schema.ts';
import { DEMO_ADMIN_ID, DEMO_CLUB_ID, seedDemo } from './db/seed.ts';
import {
	changeInvoiceAmount,
	generateInvoices,
	getBillableAthletes,
	getBilledAthletes,
	getInvoice,
	getInvoicePeriods,
	listInvoices,
	recordPayment,
	type GenerateDraft
} from './tagihan.ts';

const today = '2026-12-23';
const db = await openLocalDatabase();

before(async () => {
	await seedDemo(db, today);
	await db.insert(s.clubs).values({ id: 'lain', name: 'Lain', sportType: 'voli', city: 'X' });
	const child = { birthDate: '2015-01-01', gender: 'L', joinedAt: '2026-01-01' } as const;
	await db.insert(s.athletes).values([
		{ ...child, id: 'asing', clubId: 'lain', fullName: 'Asing' },
		{ ...child, id: 'berhenti', clubId: DEMO_CLUB_ID, fullName: 'Berhenti', status: 'nonaktif' },
		{ ...child, id: 'lepas', clubId: DEMO_CLUB_ID, fullName: 'Tanpa Kelompok' }
	]);
});

const draft: GenerateDraft = {
	period: '2027-02',
	teamId: 'u10',
	defaultAmount: '150.000',
	dueDate: '2027-02-10',
	amounts: { 'u10-2': '100000' },
	selected: null
};
const generate = (patch: Partial<GenerateDraft>) =>
	generateInvoices(db, DEMO_CLUB_ID, { ...draft, ...patch }, today);
const ofPeriod = (month: number) =>
	db
		.select()
		.from(s.invoices)
		.where(and(eq(s.invoices.periodYear, 2027), eq(s.invoices.periodMonth, month)));

test('anak yang bisa ditagih: hanya yang aktif di klub ini, termasuk tanpa kelompok', async () => {
	const list = await getBillableAthletes(db, DEMO_CLUB_ID);
	assert.equal(list.length, 43);
	assert.equal(list.find((a) => a.id === 'lepas')?.teamName, null);
	assert.ok(!list.some((a) => a.id === 'berhenti' || a.id === 'asing'));
	assert.deepEqual(await getBilledAthletes(db, DEMO_CLUB_ID, ['2026-11']), { '2026-11': ['u13-1'] });
	assert.deepEqual(await getBilledAthletes(db, 'lain', ['2026-11', '2026-12']), {});
});

test('daftar tagihan: status, bulan, kelompok, dan total', async () => {
	const query = { view: 'belum', month: null, teamId: null } as const;
	const list = async (patch: Partial<BillingQuery>) => {
		const { invoices, totals } = await listInvoices(db, DEMO_CLUB_ID, { ...query, ...patch }, today);
		return { ids: invoices.map((i) => i.athleteId), totals };
	};
	const open = await list({});
	assert.deepEqual(open.ids.slice(0, 4), ['u13-1', 'basket-1', 'u10-1', 'u10-2']);
	assert.equal(open.ids.length, 7);
	assert.deepEqual(open.totals, {
		billed: 1_300_000,
		paid: 300_000,
		lateCount: 3,
		lateAmount: 450_000
	});
	assert.equal((await list({ view: 'terlambat' })).ids.length, 3);
	assert.deepEqual((await list({ view: 'sebagian' })).ids, ['u10-1', 'u13-2']);
	assert.deepEqual((await list({ view: 'lunas' })).ids, ['u10-3']);
	assert.equal((await list({ view: 'semua' })).ids.at(-1), 'u10-3');
	assert.deepEqual((await list({ month: '2026-11' })).ids, ['u13-1']);
	assert.equal((await list({ teamId: 'basket' })).totals.billed, 400_000);
	assert.deepEqual(await getInvoicePeriods(db, DEMO_CLUB_ID), ['2026-12', '2026-11']);
	assert.deepEqual((await listInvoices(db, 'lain', { ...query, view: 'semua' }, today)).invoices, []);
	assert.deepEqual(await getInvoicePeriods(db, 'lain'), []);
});

test('satu kelompok: nominal umum dan khusus, status awal belum bayar', async () => {
	assert.deepEqual(await generate({}), { created: 14, errors: null });
	const rows = await ofPeriod(2);
	assert.equal(rows.length, 14);
	assert.equal(rows.find((r) => r.athleteId === 'u10-2')?.amount, 100_000);
	assert.equal(rows.find((r) => r.athleteId === 'u10-1')?.amount, 150_000);
	assert.ok(rows.every((r) => r.status === 'belum_bayar' && r.clubId === DEMO_CLUB_ID));
});

test('dijalankan lagi: yang sudah ditagih dilewati', async () => {
	assert.ok((await generate({})).errors?.selected);
	assert.equal((await generate({ teamId: '' })).created, 29);
	assert.equal((await ofPeriod(2)).length, 43);
});

test('dua pengurus menyimpan bersamaan tidak membuat tagihan dobel', async () => {
	const results = await Promise.all([
		generate({ period: '2027-01' }),
		generate({ period: '2027-01' })
	]);
	assert.equal(results[0].created + results[1].created, 14);
	assert.equal((await ofPeriod(1)).length, 14);
});

test('isian yang ditolak tidak menyimpan apa pun', async () => {
	const count = await db.$count(s.invoices);
	assert.ok((await generate({ period: '2027-03', selected: ['asing', 'berhenti'] })).errors?.selected);
	assert.ok((await generate({ period: '2030-01' })).errors?.period);
	assert.ok((await generate({ period: '2027-03', defaultAmount: '-1' })).errors?.defaultAmount);
	assert.ok((await generate({ period: '2027-03', amounts: { 'u10-1': 'x' } })).errors?.amounts['u10-1']);
	assert.equal(await db.$count(s.invoices), count);
});

test('mengubah nominal: status menyesuaikan, tidak boleh di bawah yang sudah dibayar', async () => {
	const [{ id }] = await db.select().from(s.invoices).where(eq(s.invoices.athleteId, 'u13-2'));
	const change = async (text: string) => {
		const error = await changeInvoiceAmount(db, DEMO_CLUB_ID, id, text);
		const invoice = await getInvoice(db, DEMO_CLUB_ID, id);
		return [error !== null, invoice?.amount, invoice?.status];
	};
	assert.deepEqual(await change('200.000'), [false, 200_000, 'sebagian']);
	assert.deepEqual(await change('99.999'), [true, 200_000, 'sebagian']);
	assert.deepEqual(await change('0'), [true, 200_000, 'sebagian']);
	assert.deepEqual(await change('100000'), [false, 100_000, 'lunas']);
	assert.deepEqual(await change('150000'), [false, 150_000, 'sebagian']);
	assert.ok(await changeInvoiceAmount(db, 'lain', id, '500000'));
	assert.equal(await getInvoice(db, 'lain', id), undefined);
	assert.equal((await getInvoice(db, DEMO_CLUB_ID, id))?.amount, 150_000);
});

const pay = (invoiceId: string, amount: string, patch = {}, clubId = DEMO_CLUB_ID) =>
	recordPayment(
		db,
		clubId,
		DEMO_ADMIN_ID,
		invoiceId,
		{ amount, paidAt: today, method: 'tunai', note: '', ...patch },
		today
	);
const invoiceOf = async (athleteId: string) => {
	const [row] = await db.select().from(s.invoices).where(eq(s.invoices.athleteId, athleteId));
	return row;
};

test('mencatat pembayaran: dicicil sampai lunas, lalu ditolak', async () => {
	const { id } = await invoiceOf('u13-1');
	const state = async () => {
		const invoice = await getInvoice(db, DEMO_CLUB_ID, id);
		return [invoice?.paidAmount, invoice?.status];
	};
	assert.equal((await pay(id, '50.000', { note: ' cicilan ' }))?.recorded, 50_000);
	assert.deepEqual(await state(), [50_000, 'sebagian']);
	assert.ok((await pay(id, '100.001'))?.errors?.amount);
	assert.ok((await pay(id, '1', { paidAt: '2026-12-24' }))?.errors?.paidAt);
	assert.deepEqual(await state(), [50_000, 'sebagian']);
	assert.equal((await pay(id, '100.000', { method: 'transfer' }))?.recorded, 100_000);
	assert.deepEqual(await state(), [150_000, 'lunas']);
	assert.ok((await pay(id, '1'))?.errors?.amount);
	const rows = await db.select().from(s.payments).where(eq(s.payments.invoiceId, id));
	assert.deepEqual(
		rows.map((r) => [r.amount, r.method, r.note, r.recordedBy]),
		[
			[50_000, 'tunai', 'cicilan', DEMO_ADMIN_ID],
			[100_000, 'transfer', null, DEMO_ADMIN_ID]
		]
	);
});

test('dua pembayaran bersamaan tidak bisa melebihi tagihan', async () => {
	const { id } = await invoiceOf('basket-1');
	const results = await Promise.all([pay(id, '200.000'), pay(id, '200.000')]);
	assert.equal(results.filter((r) => r?.recorded).length, 1);
	assert.equal((await getInvoice(db, DEMO_CLUB_ID, id))?.paidAmount, 200_000);
	assert.equal(await db.$count(s.payments, eq(s.payments.invoiceId, id)), 1);
});

test('pembayaran ke tagihan klub lain tidak tersimpan', async () => {
	const { id } = await invoiceOf('basket-2');
	const count = await db.$count(s.payments);
	assert.equal(await pay(id, '1.000', {}, 'lain'), undefined);
	assert.equal(await db.$count(s.payments), count);
});
