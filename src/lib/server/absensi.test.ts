import assert from 'node:assert/strict';
import { before, test } from 'node:test';
import { eq } from 'drizzle-orm';
import { attendanceSummary, type AttendanceRecords, type AttendanceStatus } from '../attendance.ts';
import { addDays } from '../format.ts';
import { getAttendanceSheet, saveAttendance } from './absensi.ts';
import { openLocalDatabase } from './db/local.ts';
import * as s from './db/schema.ts';
import { DEMO_ADMIN_ID, DEMO_CLUB_ID, seedDemo } from './db/seed.ts';
import { getSession } from './jadwal.ts';

const today = '2026-12-23';
const db = await openLocalDatabase();

before(async () => {
	await seedDemo(db, today);
	await db.insert(s.users).values({ id: 'kedua', name: 'B', email: 'b@example.com' });
	await db.insert(s.clubs).values({ id: 'lain', name: 'Lain', sportType: 'voli', city: 'X' });
});

async function sheetOf(id: string) {
	const sheet = await getAttendanceSheet(db, DEMO_CLUB_ID, id);
	assert.ok(sheet);
	return sheet;
}
const all = (ids: { id: string }[], status: AttendanceStatus): AttendanceRecords =>
	Object.fromEntries(ids.map(({ id }) => [id, status]));

test('lembar absensi: urut nama alami, hanya anak aktif yang sudah bergabung', async () => {
	const child = { clubId: DEMO_CLUB_ID, teamId: 'u13', birthDate: '2015-01-01', gender: 'L' } as const;
	await db.insert(s.athletes).values([
		{ ...child, id: 'berhenti', fullName: 'Berhenti', joinedAt: '2026-01-01', status: 'nonaktif' },
		{ ...child, id: 'nanti', fullName: 'Nanti', joinedAt: addDays(today, 1) }
	]);
	const { athletes, records, session } = await sheetOf('s2');
	assert.deepEqual(
		athletes.map((a) => a.id),
		Array.from({ length: 16 }, (_, i) => `u13-${i + 1}`)
	);
	assert.equal(session.athleteCount, 16);
	assert.deepEqual(records, {});
	assert.equal(await getAttendanceSheet(db, 'lain', 's2'), undefined);
});

test('absensi belum lengkap atau belum harinya tidak menyimpan apa pun', async () => {
	const sheet = await sheetOf('s2');
	const before = await db.$count(s.attendances);
	const records = all(sheet.athletes, 'hadir');
	const { 'u13-16': _, ...partial } = records;
	assert.equal(await saveAttendance(db, DEMO_ADMIN_ID, sheet, partial, today), 'belum-lengkap');
	const early = await saveAttendance(db, DEMO_ADMIN_ID, sheet, records, addDays(today, -1));
	assert.equal(early, 'belum-harinya');
	const empty = await saveAttendance(db, DEMO_ADMIN_ID, { ...sheet, athletes: [] }, {}, today);
	assert.equal(empty, 'belum-lengkap');
	assert.equal(await db.$count(s.attendances), before);
});

test('menyimpan lalu mengubah: tidak dobel, pencatat berganti hanya untuk yang diubah', async () => {
	const sheet = await sheetOf('s2');
	const records = all(sheet.athletes, 'hadir');
	assert.equal(await saveAttendance(db, DEMO_ADMIN_ID, sheet, records, today), 'tersimpan');
	const changed = { ...records, 'u13-1': 'sakit' as const, asing: 'hadir' as const };
	assert.equal(await saveAttendance(db, 'kedua', sheet, changed, today), 'tersimpan');

	const rows = await db.select().from(s.attendances).where(eq(s.attendances.sessionId, 's2'));
	assert.equal(rows.length, 16);
	assert.deepEqual(
		rows.filter((r) => r.recordedBy === 'kedua').map((r) => [r.athleteId, r.status]),
		[['u13-1', 'sakit']]
	);
	assert.equal((await getSession(db, DEMO_CLUB_ID, 's2'))?.presentCount, 15);
});

test('riwayat absensi tidak berubah saat isi kelompok berubah', async () => {
	await db.update(s.athletes).set({ teamId: 'u10' }).where(eq(s.athletes.id, 'u13-2'));
	const { athletes, records } = await sheetOf('s2');
	assert.equal(athletes.length, 16);
	assert.equal(records['u13-2'], 'hadir');
});

test('ringkasan sesi: jumlah per status, persen kosong bila belum diabsen', async () => {
	const done = attendanceSummary(await sheetOf('p1'));
	assert.deepEqual([done.present, done.total, done.percent], [9, 12, 75]);
	assert.deepEqual(
		done.groups.map((g) => [g.id, g.names.length]),
		[['hadir', 9], ['izin', 1], ['sakit', 1], ['alpa', 1]]
	);
	const open = attendanceSummary(await sheetOf('s3'));
	assert.deepEqual([open.present, open.total, open.percent], [0, 12, null]);
});
