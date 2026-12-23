import assert from 'node:assert/strict';
import { test } from 'node:test';
import { addDays, dueLabel, longDate, monthYear, pastDate, rupiah, shortDate, todayInJakarta } from './format.ts';

const today = '2026-12-23';

test('rupiah', () => {
	assert.equal(rupiah(0), 'Rp0');
	assert.equal(rupiah(1_250_000), 'Rp1.250.000');
	assert.equal(rupiah(-50_000), '-Rp50.000');
});

test('tanggal', () => {
	assert.equal(longDate(today), 'Rabu, 23 Desember 2026');
	assert.equal(monthYear(3, 2025), 'Maret 2025');
	assert.equal(shortDate('2026-12-05', today), '5 Des');
	assert.equal(shortDate('2027-01-02', today), '2 Jan 2027');
	assert.equal(addDays('2026-12-31', 1), '2027-01-01');
});

test('tanggal lampau', () => {
	assert.equal(pastDate(today, today), 'hari ini');
	assert.equal(pastDate('2026-12-22', today), 'kemarin');
	assert.equal(pastDate('2026-12-20', today), '20 Des');
});

test('jatuh tempo', () => {
	assert.equal(dueLabel('2026-12-10', today), 'Terlambat 13 hari');
	assert.equal(dueLabel(today, today), 'Jatuh tempo hari ini');
	assert.equal(dueLabel('2026-12-24', today), 'Jatuh tempo besok');
	assert.equal(dueLabel('2026-12-28', today), 'Jatuh tempo 28 Des');
});

test('hari berganti mengikuti waktu Jakarta', () => {
	assert.equal(todayInJakarta(new Date('2026-12-22T16:59:00Z')), '2026-12-22');
	assert.equal(todayInJakarta(new Date('2026-12-22T17:00:00Z')), '2026-12-23');
});
