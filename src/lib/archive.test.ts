import assert from 'node:assert/strict';
import { test } from 'node:test';
import { archiveBackHref, archiveHref, archiveRange, attendanceRate, byMonth, parseArchiveQuery } from './archive.ts';

const options = {
	years: [2026, 2024],
	teams: [
		{ id: 'a', name: 'A' },
		{ id: 'b', name: 'B' }
	],
	athletes: [{ id: 'x', name: 'X', teamId: 'a' }]
};
const all = { month: null, teamId: null, athleteId: null };
const parse = (query: string, years = options.years) =>
	parseArchiveQuery(new URLSearchParams(query), { ...options, years }, '2027-01-05');

test('pilihan arsip: yang tidak dikenal kembali ke tahun terbaru dan semua kelompok', () => {
	assert.deepEqual(parse(''), { ...all, year: 2026 });
	assert.deepEqual(parse('tahun=2024&kelompok=a'), { ...all, year: 2024, teamId: 'a' });
	assert.deepEqual(parse('bulan=2&anak=x'), { ...all, year: 2026, month: 2, athleteId: 'x' });
	assert.deepEqual(parse('bulan=13&anak=y'), { ...all, year: 2026 });
	assert.equal(parse('kelompok=b&anak=x').athleteId, null);
	assert.deepEqual(parse('tahun=2025&kelompok=x'), { ...all, year: 2026 });
	assert.deepEqual(parse('', []), { ...all, year: 2027 });
	assert.equal(archiveHref('/r', { year: 2024, teamId: 'a' }), '/r?tahun=2024&kelompok=a');
});

test('per bulan: terbaru dulu, urutan isi tetap', () => {
	const groups = byMonth(['2026-01-09', '2026-03-02', '2026-01-02'], (d) => d.slice(0, 7));
	assert.deepEqual(groups.map((g) => [g.label, g.items.length]), [
		['Maret 2026', 1],
		['Januari 2026', 2]
	]);
	assert.deepEqual(groups[1].items, ['2026-01-09', '2026-01-02']);
});

test('persen hadir dihitung dari semua catatan', () => {
	const none = { hadir: 0, izin: 0, sakit: 0, alpa: 0 };
	const rate = attendanceRate([{ counts: { ...none, hadir: 1 } }, { counts: { ...none, alpa: 3 } }]);
	assert.deepEqual(rate, { present: 1, total: 4, percent: 25 });
	assert.equal(attendanceRate([]).percent, null);
});

test('rentang tanggal: setahun penuh atau satu bulan', () => {
	assert.deepEqual(archiveRange({ year: 2026, month: null }), { from: '2026-01-01', to: '2026-12-31' });
	assert.deepEqual(archiveRange({ year: 2024, month: 2 }), { from: '2024-02-01', to: '2024-02-29' });
});

test('kembali dari detail: saringan dipertahankan, tanpa saringan memakai tahun datanya', () => {
	const back = (query: string) => archiveBackHref('/r', new URLSearchParams(query), 2025);
	assert.equal(back('tahun=2026&anak=x'), '/r?tahun=2026&anak=x');
	assert.equal(back(''), '/r?tahun=2025');
});
