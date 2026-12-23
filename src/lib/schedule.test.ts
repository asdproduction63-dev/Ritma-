import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseScheduleQuery, scheduleDates, scheduleHref, sessionState, switchView } from './schedule.ts';

const today = '2026-12-23';
const parse = (search: string) => parseScheduleQuery(new URLSearchParams(search), today);

test('alamat jadwal: bawaan dan nilai tidak sah', () => {
	const week = { view: 'minggu', date: '2026-12-21', teamId: null };
	assert.deepEqual(parse(''), week);
	assert.deepEqual(parse('tampilan=bulan&tanggal=2026-02-30&kelompok='), week);
	assert.deepEqual(parse('tampilan=hari'), { view: 'hari', date: today, teamId: null });
	assert.equal(parse('tanggal=2027-01-03').date, '2026-12-28');
});

test('alamat jadwal: bolak-balik tanpa kehilangan pilihan', () => {
	for (const href of [
		'/jadwal',
		'/jadwal?tampilan=hari',
		'/jadwal?tampilan=hari&tanggal=2026-12-24&kelompok=u10',
		'/jadwal?tanggal=2026-12-28&kelompok=u10'
	]) {
		assert.equal(scheduleHref(parse(href.split('?')[1] ?? ''), today), href);
	}
});

test('pindah tampilan', () => {
	assert.equal(switchView(parse(''), 'hari', today).date, today);
	assert.equal(switchView(parse('tanggal=2026-12-28'), 'hari', today).date, '2026-12-28');
	assert.equal(switchView(parse('tampilan=hari&tanggal=2026-12-31'), 'minggu', today).date, '2026-12-28');
	assert.equal(scheduleDates(parse('')).length, 7);
	assert.deepEqual(scheduleDates(parse('tampilan=hari')), [today]);
});

test('keadaan sesi', () => {
	const at = (date: string, attendanceRecorded = false) =>
		sessionState({ date, startTime: '15:30', attendanceRecorded }, today, '15:30');
	assert.equal(at('2026-12-22'), 'perlu-diabsen');
	assert.equal(at(today), 'perlu-diabsen');
	assert.equal(at('2026-12-24'), 'akan-datang');
	assert.equal(at(today, true), 'diabsen');
	const early = { date: today, startTime: '15:30', attendanceRecorded: false };
	assert.equal(sessionState(early, today, '15:29'), 'belum-mulai');
});
