import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
	amountError,
	billableFor,
	buildInvoices,
	parseRupiah,
	readInvoiceDraft,
	type InvoiceDraft
} from './invoice-form.ts';

const athletes = ['a', 'b', 'c'].map((id) => ({
	id,
	name: id,
	teamId: id === 'c' ? 'basket' : 'u10',
	teamName: null
}));
const draft: InvoiceDraft = {
	period: '2026-12',
	teamId: '',
	defaultAmount: '150.000',
	dueDate: '2026-12-10',
	amounts: { b: 'Rp100.000' },
	selected: ['a', 'b']
};

test('membaca nominal rupiah', () => {
	for (const [text, value] of [
		['150000', 150_000],
		['150.000', 150_000],
		['Rp1.250.000', 1_250_000],
		[' rp 50.000 ', 50_000]
	] as const) {
		assert.equal(parseRupiah(text), value, text);
	}
	for (const bad of ['', '150,000', '150.00', '15.0000', '-5', '1e5', 'seratus']) {
		assert.equal(parseRupiah(bad), null, bad);
	}
	assert.ok(amountError('0'));
	assert.ok(amountError('100.000.001'));
	assert.equal(amountError('100.000.000'), undefined);
});

test('anak yang sudah punya tagihan bulan itu dilewati', () => {
	const { open, skipped } = billableFor(athletes, ['a'], 'u10');
	assert.deepEqual([open.map((x) => x.id), skipped.map((x) => x.id)], [['b'], ['a']]);
	assert.equal(billableFor(athletes, [], '').open.length, 3);
});

test('membuat tagihan: nominal umum dan nominal khusus', () => {
	const { invoices } = buildInvoices(draft, athletes);
	assert.deepEqual(
		invoices?.map((i) => [i.athleteId, i.amount, i.periodMonth, i.periodYear, i.dueDate]),
		[
			['a', 150_000, 12, 2026, '2026-12-10'],
			['b', 100_000, 12, 2026, '2026-12-10']
		]
	);
	assert.equal(buildInvoices({ ...draft, selected: ['a', 'asing'] }, athletes).invoices?.length, 1);
});

test('membuat tagihan: kesalahan isian', () => {
	const errors = (patch: Partial<InvoiceDraft>) =>
		buildInvoices({ ...draft, ...patch }, athletes).errors;
	assert.ok(errors({ selected: [] })?.selected);
	assert.ok(errors({ period: '2026-13' })?.period);
	assert.ok(errors({ dueDate: '' })?.dueDate);
	assert.ok(errors({ defaultAmount: '' })?.defaultAmount);
	assert.deepEqual(Object.keys(errors({ amounts: { b: 'x', c: 'x' } })?.amounts ?? {}), ['b']);
	assert.equal(errors({ defaultAmount: '', selected: ['b'] }), null);
});

test('membaca isian formulir tagihan', () => {
	const form = new FormData();
	form.set('period', '2026-12');
	form.set('nominal-a', '1');
	form.append('anak', 'a');
	form.append('anak', 'b');
	const read = readInvoiceDraft(form);
	assert.deepEqual([read.amounts, read.selected, read.dueDate], [{ a: '1' }, ['a', 'b'], '']);
});
