import assert from 'node:assert/strict';
import { test } from 'node:test';
import { missingAthletes, readAttendance, summarizeAttendance } from './attendance.ts';

test('absensi: hanya status sah dari anak yang terdaftar', () => {
	const form = new FormData();
	form.set('status-a', 'hadir');
	form.set('status-b', 'bolos');
	form.set('status-asing', 'hadir');
	const records = readAttendance(form, ['a', 'b', 'c']);
	assert.deepEqual(records, { a: 'hadir' });
	assert.deepEqual(missingAthletes(records, ['a', 'b', 'c']), ['b', 'c']);
});

test('absensi: ringkasan', () => {
	assert.equal(
		summarizeAttendance({ a: 'sakit', b: 'hadir', c: 'hadir', d: 'alpa' }),
		'2 hadir, 1 sakit, 1 alpa'
	);
	assert.equal(summarizeAttendance({}), '');
});
