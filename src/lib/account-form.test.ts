import assert from 'node:assert/strict';
import { test } from 'node:test';
import { clubSchema, readForm, safeNext, signInSchema, signUpSchema } from './account-form.ts';

const form = (values: Record<string, string>) => {
	const data = new FormData();
	for (const [name, value] of Object.entries(values)) data.set(name, value);
	return data;
};

test('daftar: email dirapikan, kesalahan per kolom, kata sandi tidak dikirim balik', () => {
	const good = readForm(signUpSchema, form({ name: ' Ani ', email: ' Ani@X.COM ', password: '12345678' }));
	assert.deepEqual(good.data, { name: 'Ani', email: 'ani@x.com', password: '12345678' });
	const bad = readForm(signUpSchema, form({ name: ' ', email: 'ani', password: '1234567' }));
	assert.deepEqual(Object.keys(bad.errors ?? {}), ['name', 'email', 'password']);
	assert.ok(!('password' in bad.values));
	assert.deepEqual(Object.keys(readForm(signInSchema, form({})).errors ?? {}), ['email', 'password']);
});

test('klub: alamat dan deskripsi boleh kosong', () => {
	const { data } = readForm(clubSchema, form({ name: 'A', sportType: 'futsal', city: 'Solo' }));
	assert.deepEqual([data?.address, data?.description], [null, null]);
});

test('tujuan setelah masuk hanya di dalam aplikasi', () => {
	assert.equal(safeNext('/tagihan?status=lunas'), '/tagihan?status=lunas');
	for (const bad of [null, '', 'https://jahat.com', '//jahat.com', '/\\jahat.com', '/\t/jahat.com']) {
		assert.equal(safeNext(bad), '/', String(bad));
	}
});
