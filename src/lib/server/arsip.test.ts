import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { ArchiveQuery } from '../archive.ts';
import { eq } from 'drizzle-orm';
import { getArchiveAthletes, getArchiveTeams, getAthleteAttendance, getAttendanceRecorders, getAttendanceYears, getInvoicePayments, getInvoiceYears, getReportYears, listArchivedInvoices, listArchivedReports, listArchivedSessions } from './arsip.ts';
import { openLocalDatabase } from './db/local.ts';
import * as s from './db/schema.ts';

const db = await openLocalDatabase();
for (const club of ['merah', 'biru']) {
	const key = (name: string) => `${club}-${name}`;
	await db.insert(s.clubs).values({ id: club, name: club, sportType: 'futsal', city: 'X' });
	await db.insert(s.teams).values([
		{ id: key('a'), clubId: club, name: key('a') },
		{ id: key('b'), clubId: club, name: key('b'), isActive: false }
	]);
	const child = { clubId: club, birthDate: '2015-01-01', gender: 'L' as const, joinedAt: '2024-01-01' };
	await db.insert(s.athletes).values([
		{ ...child, id: key('1'), fullName: key('1') },
		{ ...child, id: key('2'), fullName: key('2') }
	]);
	const session = { clubId: club, title: 'Latihan', startTime: '07:00', endTime: '08:00' };
	await db.insert(s.trainingSessions).values([
		{ ...session, id: key('lama'), teamId: key('b'), date: '2024-12-31' },
		{ ...session, id: key('awal'), teamId: key('a'), date: '2026-01-01' },
		{ ...session, id: key('akhir'), teamId: key('b'), date: '2026-12-31' },
		{ ...session, id: key('kosong'), teamId: key('a'), date: '2025-05-05' }
	]);
	await db.insert(s.attendances).values([
		{ sessionId: key('lama'), athleteId: key('1'), status: 'hadir' },
		{ sessionId: key('awal'), athleteId: key('1'), status: 'hadir' },
		{ sessionId: key('awal'), athleteId: key('2'), status: 'alpa' },
		{ sessionId: key('akhir'), athleteId: key('1'), status: 'izin' }
	]);
}
const query = (year: number, rest: Partial<ArchiveQuery> = {}): ArchiveQuery => ({
	year,
	month: null,
	teamId: null,
	athleteId: null,
	...rest
});
const ids = async (year: number, teamId: string | null = null) =>
	(await listArchivedSessions(db, 'merah', query(year, { teamId }))).map((r) => r.id);

test('absensi: hanya tahun dan klub itu, sesi yang belum diabsen tidak ikut', async () => {
	assert.deepEqual(await getAttendanceYears(db, 'merah'), [2026, 2024]);
	assert.deepEqual(await ids(2026), ['merah-akhir', 'merah-awal']);
	assert.deepEqual(await ids(2024), ['merah-lama']);
	assert.deepEqual(await ids(2025), []);
	assert.deepEqual(await ids(2026, 'merah-a'), ['merah-awal']);
	assert.deepEqual(await ids(2026, 'biru-a'), []);
	const [, first] = await listArchivedSessions(db, 'merah', query(2026));
	assert.deepEqual(first.counts, { hadir: 1, izin: 0, sakit: 0, alpa: 1 });
});

test('kelompok nonaktif tetap bisa dipilih', async () => {
	assert.deepEqual((await getArchiveTeams(db, 'merah')).map((t) => t.name), [
		'merah-a',
		'merah-b (nonaktif)'
	]);
});

test('kehadiran satu anak: semua kelompoknya, terbaru dulu, hanya dari klub sendiri', async () => {
	const own = await getAthleteAttendance(db, 'merah', 'merah-1');
	assert.deepEqual(own?.sessions.map((x) => [x.id, x.status]), [
		['merah-akhir', 'izin'],
		['merah-awal', 'hadir'],
		['merah-lama', 'hadir']
	]);
	assert.equal(await getAthleteAttendance(db, 'merah', 'biru-1'), undefined);
});

test('tagihan: menurut bulan tagihan, dengan pembayarannya, hanya klub sendiri', async () => {
	for (const club of ['merah', 'biru']) {
		const invoice = { clubId: club, athleteId: `${club}-1`, amount: 100_000, dueDate: '2025-12-10' };
		await db.insert(s.invoices).values([
			{ ...invoice, id: `${club}-des`, periodYear: 2025, periodMonth: 12, paidAmount: 60_000, status: 'sebagian' },
			{ ...invoice, id: `${club}-jan`, periodYear: 2026, periodMonth: 1 }
		]);
		await db.insert(s.payments).values([
			{ invoiceId: `${club}-des`, amount: 40_000, paidAt: '2026-01-05', method: 'transfer' },
			{ invoiceId: `${club}-des`, amount: 20_000, paidAt: '2025-12-20', method: 'tunai' }
		]);
	}
	const list = (year: number, teamId: string | null = null) =>
		listArchivedInvoices(db, 'merah', query(year, { teamId }));
	assert.deepEqual(await getInvoiceYears(db, 'merah'), [2026, 2025]);
	const [december, ...rest] = await list(2025);
	assert.equal(rest.length, 0);
	assert.deepEqual([december.id, december.payments.map((p) => p.amount)], ['merah-des', [20_000, 40_000]]);
	assert.deepEqual((await list(2026)).map((i) => [i.id, i.payments.length]), [['merah-jan', 0]]);
	assert.deepEqual(await list(2026, 'biru-a'), []);
	const paid = await getInvoicePayments(db, 'merah', 'merah-des');
	assert.deepEqual(paid.map((p) => [p.amount, p.recordedBy]), [[40_000, null], [20_000, null]]);
	assert.deepEqual(await getInvoicePayments(db, 'merah', 'biru-des'), []);
});

test('rapor: per tahun dengan rata-rata, hanya klub sendiri', async () => {
	await db.update(s.athletes).set({ teamId: 'merah-a' }).where(eq(s.athletes.id, 'merah-1'));
	for (const [id, club, periodYear, periodMonth] of [
		['m1', 'merah', 2025, 12],
		['m2', 'merah', 2026, 2],
		['m3', 'merah', 2026, 10],
		['b1', 'biru', 2026, 3]
	] as const) {
		const report = { id, clubId: club, athleteId: `${club}-1`, periodYear, periodMonth, level: 'Dasar' };
		await db.insert(s.assessments).values(report);
		await db.insert(s.assessmentItems).values([
			{ assessmentId: id, aspect: 'teknik', score: 3 },
			{ assessmentId: id, aspect: 'disiplin', score: 4 }
		]);
	}
	const list = (teamId: string | null) => listArchivedReports(db, 'merah', query(2026, { teamId }));
	assert.deepEqual(await getReportYears(db, 'merah'), [2026, 2025]);
	assert.deepEqual((await list(null)).map((r) => [r.id, r.period, r.average]), [
		['m3', '2026-10', 3.5],
		['m2', '2026-02', 3.5]
	]);
	assert.equal((await list('merah-a')).length, 2);
	assert.equal((await list('merah-b')).length, 0);
});

test('saringan bulan dan anak berlaku di ketiga riwayat', async () => {
	const child = query(2026, { athleteId: 'merah-2' });
	const [only, ...rest] = await listArchivedSessions(db, 'merah', child);
	assert.deepEqual([only.id, only.counts, rest.length], ['merah-awal', { hadir: 0, izin: 0, sakit: 0, alpa: 1 }, 0]);
	assert.deepEqual(await listArchivedInvoices(db, 'merah', child), []);
	assert.deepEqual(await listArchivedReports(db, 'merah', child), []);

	const lists = [listArchivedSessions, listArchivedInvoices, listArchivedReports];
	const inMonth = async (month: number) =>
		(await Promise.all(lists.map((list) => list(db, 'merah', query(2026, { month }))))).map((r) => r.length);
	assert.deepEqual(await inMonth(1), [1, 1, 0]);
	assert.deepEqual(await inMonth(2), [0, 0, 1]);

	await db.update(s.athletes).set({ status: 'nonaktif' }).where(eq(s.athletes.id, 'merah-2'));
	assert.deepEqual((await getArchiveAthletes(db, 'merah')).map((a) => a.name), ['merah-1', 'merah-2 (nonaktif)']);
});

test('pengisi absensi: nama tanpa pengulangan dan waktu perubahan terakhir', async () => {
	assert.deepEqual((await getAttendanceRecorders(db, 'merah', 'merah-awal')).names, []);
	await db.insert(s.users).values({ id: 'u', name: 'Pelatih Uji', email: 'u@example.com' });
	const later = new Date('2026-01-02T03:04:05Z');
	await db
		.update(s.attendances)
		.set({ recordedBy: 'u', recordedAt: later })
		.where(eq(s.attendances.sessionId, 'merah-awal'));
	assert.deepEqual(await getAttendanceRecorders(db, 'merah', 'merah-awal'), {
		names: ['Pelatih Uji'],
		lastChange: later
	});
	assert.deepEqual(await getAttendanceRecorders(db, 'biru', 'merah-awal'), { names: [], lastChange: null });
});
