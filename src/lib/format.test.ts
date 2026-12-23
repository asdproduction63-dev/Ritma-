import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
	addDays,
	dueLabel,
	isIsoDate,
	longDate,
	monthYear,
	pastDate,
	rupiah,
	shortDate,
	timeInJakarta,
	todayInJakarta,
	weekRange,
	weekStart,
	sessionDay
} from './format.ts';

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

test('minggu dimulai hari Senin', () => {
	assert.equal(weekStart('2026-12-23'), '2026-12-21');
	assert.equal(weekStart('2026-12-21'), '2026-12-21');
	assert.equal(weekStart('2026-12-27'), '2026-12-21');
});

test('rentang minggu', () => {
	assert.equal(weekRange('2026-12-21'), '21 sampai 27 Desember 2026');
	assert.equal(weekRange('2026-11-30'), '30 November sampai 6 Desember 2026');
	assert.equal(weekRange('2026-12-28'), '28 Desember 2026 sampai 3 Januari 2027');
});

test('validasi tanggal', () => {
	assert.equal(isIsoDate('2026-02-28'), true);
	for (const bad of ['2026-02-30', '2026-13-01', '', 'besok', '2026-1-1']) {
		assert.equal(isIsoDate(bad), false, bad);
	}
});

test('jam Jakarta memakai format 24 jam', () => {
	assert.equal(timeInJakarta(new Date('2026-12-22T17:05:00Z')), '00:05');
	assert.equal(timeInJakarta(new Date('2026-12-22T08:30:00Z')), '15:30');
});

test('hari latihan: hari ini, besok, lalu nama hari, tahun hanya bila berbeda', () => {
	const at = (iso: string) => sessionDay(iso, '2026-12-30');
	assert.equal(at('2026-12-30'), 'Hari ini, 30 Des');
	assert.equal(at('2026-12-31'), 'Besok, 31 Des');
	assert.equal(at('2027-01-01'), 'Jumat, 1 Jan 2027');
});
