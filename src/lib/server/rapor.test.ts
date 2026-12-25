import assert from 'node:assert/strict';
import { before, test } from 'node:test';
import { eq } from 'drizzle-orm';
import type { ReportInput } from '../report.ts';
import { openLocalDatabase } from './db/local.ts';
import * as s from './db/schema.ts';
import { DEMO_CLUB_ID as club, seedDemo } from './db/seed.ts';
import { getReportHistory, getReportSheet, listReports, saveReport } from './rapor.ts';

const db = await openLocalDatabase();
const child = 'u10-1';
const input = (level: string, score = 3, note = ''): ReportInput => ({
	scores: { teknik: score, kebugaran: score, 'kerja-sama': score, disiplin: score },
	level,
	note
});
const currentLevel = async (id = child) =>
	(await db.select().from(s.athletes).where(eq(s.athletes.id, id)))[0].currentLevel;

before(() => seedDemo(db, '2026-12-23'));

test('rapor yang belum lengkap tidak menyimpan apa pun', async () => {
	const { teknik: _, ...partial } = input('Level 1').scores;
	for (const bad of [
		{ ...input('Level 1'), scores: partial },
		{ ...input('Level 1'), level: null },
		input('Level 1', 3, 'x'.repeat(1001))
	]) {
		assert.equal(await saveReport(db, club, child, '2026-12', bad), false);
	}
	assert.equal(await db.$count(s.assessments), 0);
	assert.equal(await currentLevel(), null);
});

test('menyimpan lalu mengubah: tidak dobel, pelatih penilai tetap tercatat', async () => {
	assert.ok(await saveReport(db, club, child, '2026-12', input('Level 2', 3, 'Awal'), 'pelatih-a'));
	assert.ok(await saveReport(db, club, child, '2026-12', input('Level 3', 5)));
	const rows = await db.select().from(s.assessments);
	assert.deepEqual(
		rows.map((r) => [r.level, r.overallNote, r.coachId]),
		[['Level 3', null, 'pelatih-a']]
	);
	assert.equal(await db.$count(s.assessmentItems), 4);
	const sheet = await getReportSheet(db, club, child, '2026-12');
	assert.deepEqual([sheet?.scores.teknik, sheet?.level, sheet?.filled], [5, 'Level 3', true]);
});

test('level terkini mengikuti rapor terbaru, bukan yang terakhir disimpan', async () => {
	assert.equal(await currentLevel(), 'Level 3');
	assert.ok(await saveReport(db, club, child, '2026-02', input('Level 1')));
	assert.equal(await currentLevel(), 'Level 3');
	assert.ok(await saveReport(db, club, child, '2027-01', input('Level 4')));
	assert.equal(await currentLevel(), 'Level 4');
});

test('daftar per bulan dan riwayat terbaru lebih dulu, hanya milik anak itu', async () => {
	const rows = await listReports(db, club, { period: '2026-12', teamId: 'u10' });
	const filled = rows.filter((r) => r.report);
	assert.deepEqual(
		filled.map((r) => [r.athleteId, r.report]),
		[[child, { level: 'Level 3', average: 5 }]]
	);
	const periods = async (id: string) =>
		(await getReportHistory(db, club, id))?.reports.map((r) => r.period);
	assert.deepEqual(await periods(child), ['2027-01', '2026-12', '2026-02']);
	assert.deepEqual(await periods('u10-2'), []);
});

test('klub lain dan pelatih kelompok lain tidak bisa membuka atau menyimpan', async () => {
	assert.equal(await saveReport(db, 'lain', child, '2026-12', input('Level 1')), false);
	assert.equal(await getReportSheet(db, 'lain', child, '2026-12'), undefined);
	assert.equal(await getReportSheet(db, club, child, '2026-12', 'pelatih-b'), undefined);
	assert.equal(await getReportHistory(db, club, child, 'pelatih-b'), undefined);
	assert.equal((await getReportSheet(db, club, child, '2026-12'))?.level, 'Level 3');
});
