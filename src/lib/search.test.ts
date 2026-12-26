import assert from 'node:assert/strict';
import { test } from 'node:test';
import { matchesName, readStatus } from './search.ts';

test('cari nama: huruf besar dan spasi tepi diabaikan', () => {
	assert.ok(matchesName('Budi Santoso', ' SANTO '));
	assert.ok(matchesName('Budi', ''));
	assert.ok(!matchesName('Budi', 'Ani'));
});

test('status dari alamat: nilai tidak dikenal menjadi aktif', () => {
	assert.deepEqual(
		[null, 'x', 'nonaktif', 'semua'].map(readStatus),
		['aktif', 'aktif', 'nonaktif', 'semua']
	);
});
