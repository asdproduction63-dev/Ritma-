import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
	averageScore,
	lastDay,
	missingAspects,
	parseReportQuery,
	readLevel,
	readNote,
	readScores,
	reportHref,
	reportPeriods,
	scoreLabel
} from './report.ts';

const today = '2026-02-10';
const parse = (search: string) => parseReportQuery(new URLSearchParams(search), today);

test('bulan: dari bulan ini mundur setahun, bulan depan ditolak', () => {
	const periods = reportPeriods(today);
	assert.deepEqual([periods[0], periods[2], periods.at(-1)], ['2026-02', '2025-12', '2025-02']);
	assert.equal(parse('bulan=2025-12').period, '2025-12');
	for (const bad of ['bulan=2026-03', 'bulan=x', '']) assert.equal(parse(bad).period, '2026-02');
});

test('alamat pendek dan bisa dibaca kembali', () => {
	assert.equal(reportHref('/rapor', parse(''), today), '/rapor');
	const query = { period: '2025-12', teamId: 'u10' };
	const href = reportHref('/rapor', query, today);
	assert.deepEqual(parse(href.split('?')[1]), query);
});

test('hari terakhir bulan dan tulisan nilai', () => {
	assert.deepEqual([lastDay('2028-02'), lastDay('2026-12')], ['2028-02-29', '2026-12-31']);
	assert.equal(scoreLabel(3.75), '3,8');
});

test('skor: hanya 1 sampai 5 yang diterima', () => {
	const form = new FormData();
	const values = { teknik: '5', kebugaran: '6', 'kerja-sama': '2.5', disiplin: '1', lain: '3' };
	for (const [id, value] of Object.entries(values)) form.set(`skor-${id}`, value);
	const scores = readScores(form);
	assert.deepEqual(scores, { teknik: 5, disiplin: 1 });
	assert.deepEqual(missingAspects(scores), ['kebugaran', 'kerja-sama']);
	assert.equal(averageScore(scores), 3);
	assert.equal(averageScore({}), null);
});

test('level: hanya dari jenjang kelompok atau level yang sudah tersimpan', () => {
	const read = (value: string) => {
		const form = new FormData();
		form.set('level', value);
		return readLevel(form, { levels: ['Pemula', 'Mahir'], level: 'Level 2' });
	};
	assert.deepEqual(['Mahir', 'Level 2', 'Level 3', ''].map(read), ['Mahir', 'Level 2', null, null]);
	assert.equal(readLevel(new FormData(), { levels: ['A'], level: null }), null);
});

test('catatan: spasi tepi dibuang, baris baru dihitung satu huruf', () => {
	const form = new FormData();
	assert.equal(readNote(form), '');
	form.set('note', '  Bagus\r\nTerus latihan \n');
	assert.equal(readNote(form), 'Bagus\nTerus latihan');
});
