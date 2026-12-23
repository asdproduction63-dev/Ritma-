import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
	billingHref,
	billingTotals,
	inView,
	isLate,
	parseBillingQuery,
	remaining,
	statusFor,
	type Invoice
} from './billing.ts';

const today = '2026-12-23';
const invoice = (amount: number, paidAmount: number, dueDate: string): Invoice => ({
	id: 'x',
	athleteId: 'a',
	athleteName: 'A',
	teamId: null,
	teamName: null,
	periodMonth: 12,
	periodYear: 2026,
	amount,
	paidAmount,
	dueDate,
	status: statusFor(amount, paidAmount),
	note: null
});

test('status mengikuti jumlah yang dibayar', () => {
	assert.equal(statusFor(150_000, 0), 'belum_bayar');
	assert.equal(statusFor(150_000, 1), 'sebagian');
	assert.equal(statusFor(150_000, 150_000), 'lunas');
	assert.equal(statusFor(0, 0), 'lunas');
	assert.equal(remaining({ amount: 100, paidAmount: 120 }), 0);
});

test('terlambat: hari jatuh tempo belum terlambat, yang lunas tidak pernah', () => {
	assert.equal(isLate(invoice(100, 0, today), today), false);
	assert.equal(isLate(invoice(100, 50, '2026-12-22'), today), true);
	assert.equal(isLate(invoice(100, 100, '2026-12-01'), today), false);
});

test('total tagihan', () => {
	const list = [
		invoice(100, 0, '2026-12-10'),
		invoice(100, 40, '2026-12-10'),
		invoice(100, 100, '2026-12-10'),
		invoice(100, 0, '2026-12-30')
	];
	assert.deepEqual(billingTotals(list, today), {
		billed: 400,
		paid: 140,
		lateCount: 2,
		lateAmount: 160
	});
	const count = (view: Parameters<typeof inView>[1]) =>
		list.filter((i) => inView(i, view, today)).length;
	assert.deepEqual(
		[count('belum'), count('terlambat'), count('sebagian'), count('lunas'), count('semua')],
		[3, 2, 1, 1, 4]
	);
});

test('alamat tagihan', () => {
	const parse = (search: string) => parseBillingQuery(new URLSearchParams(search));
	assert.deepEqual(parse('status=aneh&bulan=2026-13&kelompok='), {
		view: 'belum',
		month: null,
		teamId: null
	});
	for (const href of ['/tagihan', '/tagihan?status=lunas&bulan=2026-12&kelompok=u10']) {
		assert.equal(billingHref(parse(href.split('?')[1] ?? '')), href);
	}
});
