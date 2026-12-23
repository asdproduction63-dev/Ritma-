import assert from 'node:assert/strict';
import { test } from 'node:test';
import { validatePayment, type PaymentValues } from './payment-form.ts';

const context = { remaining: 100_000, today: '2026-12-23' };
const values: PaymentValues = {
	amount: '100.000',
	paidAt: '2026-12-23',
	method: 'tunai',
	note: '  '
};
const errors = (patch: Partial<PaymentValues>) =>
	Object.keys(validatePayment({ ...values, ...patch }, context).errors ?? {});

test('pembayaran yang benar', () => {
	assert.deepEqual(validatePayment(values, context).data, {
		amount: 100_000,
		paidAt: '2026-12-23',
		method: 'tunai',
		note: null
	});
	assert.deepEqual(errors({ amount: '1' }), []);
});

test('pembayaran yang ditolak', () => {
	assert.deepEqual(errors({ amount: '100.001' }), ['amount']);
	assert.deepEqual(errors({ amount: '0' }), ['amount']);
	assert.deepEqual(errors({ amount: '' }), ['amount']);
	assert.deepEqual(errors({ paidAt: '2026-12-24' }), ['paidAt']);
	assert.deepEqual(errors({ paidAt: '' }), ['paidAt']);
	assert.deepEqual(errors({ method: 'cek' }), ['method']);
	assert.deepEqual(errors({ note: 'a'.repeat(501) }), ['note']);
});
