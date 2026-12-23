import assert from 'node:assert/strict';
import { before, test } from 'node:test';
import { eq } from 'drizzle-orm';
import { addDays } from '../format.ts';
import { isClubAdmin } from './access.ts';
import { openLocalDatabase } from './db/local.ts';
import * as s from './db/schema.ts';
import { DEMO_ADMIN_ID, DEMO_CLUB_ID, seedDemo } from './db/seed.ts';
import {
	getActiveTeams,
	getDashboardSummary,
	getRecentAttendance,
	getTodaySessions,
	getUnpaidInvoices
} from './ringkasan.ts';

const today = '2026-12-23';
const OTHER = 'klub-lain';
const db = await openLocalDatabase();

before(async () => {
	await seedDemo(db, today);
	await db.insert(s.clubs).values({ id: OTHER, name: 'Klub Lain', sportType: 'voli', city: 'Medan' });
	await db.insert(s.teams).values({ id: 'voli', clubId: OTHER, name: 'Voli' });
	await db.insert(s.trainingSessions).values({
		clubId: OTHER,
		teamId: 'voli',
		title: 'Servis',
		date: today,
		startTime: '06:00',
		endTime: '07:00'
	});
});

test('hanya pengurus aktif di klubnya sendiri yang lolos', async () => {
	assert.equal(await isClubAdmin(db, DEMO_ADMIN_ID, DEMO_CLUB_ID), true);
	assert.equal(await isClubAdmin(db, DEMO_ADMIN_ID, OTHER), false);
	await db.insert(s.users).values([
		{ id: 'pelatih', name: 'P', email: 'p@example.com' },
		{ id: 'mantan', name: 'M', email: 'm@example.com' }
	]);
	await db.insert(s.clubMembers).values([
		{ clubId: DEMO_CLUB_ID, userId: 'pelatih', role: 'coach' },
		{ clubId: DEMO_CLUB_ID, userId: 'mantan', role: 'admin', status: 'nonaktif' }
	]);
	assert.equal(await isClubAdmin(db, 'pelatih', DEMO_CLUB_ID), false);
	assert.equal(await isClubAdmin(db, 'mantan', DEMO_CLUB_ID), false);
});

test('sesi hari ini: urut jam, hanya klub dan tanggal yang diminta', async () => {
	const sessions = await getTodaySessions(db, DEMO_CLUB_ID, today);
	assert.deepEqual(
		sessions.map((x) => [x.id, x.athleteCount, x.attendanceRecorded]),
		[
			['s1', 14, true],
			['s2', 16, false],
			['s3', 12, false]
		]
	);
	assert.deepEqual(await getTodaySessions(db, DEMO_CLUB_ID, addDays(today, 1)), []);
});

test('sesi hari ini: anak nonaktif tidak dihitung, pelatih boleh kosong', async () => {
	await db.update(s.athletes).set({ status: 'nonaktif' }).where(eq(s.athletes.id, 'u13-16'));
	const second = (await getTodaySessions(db, DEMO_CLUB_ID, today))[1];
	await db.update(s.athletes).set({ status: 'aktif' }).where(eq(s.athletes.id, 'u13-16'));
	assert.equal(second.athleteCount, 15);
	const [other] = await getTodaySessions(db, OTHER, today);
	assert.equal(other.coachName, null);
	assert.equal(other.athleteCount, 0);
});

test('anak aktif: per kelompok, termasuk yang belum punya kelompok', async () => {
	const child = { clubId: DEMO_CLUB_ID, birthDate: '2015-01-01', gender: 'P', joinedAt: today } as const;
	await db.insert(s.athletes).values([
		{ ...child, id: 'lepas', fullName: 'Tanpa Kelompok' },
		{ ...child, id: 'keluar', fullName: 'Nonaktif', teamId: 'u10', status: 'nonaktif' }
	]);
	const teams = await getActiveTeams(db, DEMO_CLUB_ID);
	await db.delete(s.athletes).where(eq(s.athletes.id, 'lepas'));
	assert.deepEqual(teams, [
		{ id: 'u13', name: 'U-13 Futsal', athleteCount: 16 },
		{ id: 'u10', name: 'U-10 Futsal', athleteCount: 14 },
		{ id: 'basket', name: 'Senior Basket', athleteCount: 12 },
		{ id: null, name: 'Belum ada kelompok', athleteCount: 1 }
	]);
	assert.deepEqual(await getActiveTeams(db, OTHER), []);
});

test('tagihan belum lunas: yang lunas tidak ikut, paling lama jatuh tempo lebih dulu', async () => {
	const list = await getUnpaidInvoices(db, DEMO_CLUB_ID);
	assert.equal(list.length, 7);
	assert.deepEqual(
		list.map((i) => i.dueDate),
		[-43, -13, -13, 0, 5, 5, 5].map((days) => addDays(today, days))
	);
	assert.equal(
		list.reduce((sum, i) => sum + i.amount - i.paidAmount, 0),
		1_000_000
	);
	assert.deepEqual(await getUnpaidInvoices(db, OTHER), []);
});

test('tagihan belum lunas: anak nonaktif tanpa kelompok tetap ditagih', async () => {
	const athlete = eq(s.athletes.id, 'u13-1');
	await db.update(s.athletes).set({ status: 'nonaktif', teamId: null }).where(athlete);
	const [first] = await getUnpaidInvoices(db, DEMO_CLUB_ID);
	await db.update(s.athletes).set({ status: 'aktif', teamId: 'u13' }).where(athlete);
	assert.equal(first.dueDate, addDays(today, -43));
	assert.equal(first.teamName, null);
});

test('kehadiran terakhir: lima sesi terbaru yang sudah diabsen', async () => {
	await db.insert(s.trainingSessions).values({
		id: 'lama',
		clubId: DEMO_CLUB_ID,
		teamId: 'u10',
		title: 'Lama',
		date: addDays(today, -30),
		startTime: '07:00',
		endTime: '08:00'
	});
	await db.insert(s.attendances).values({ sessionId: 'lama', athleteId: 'u10-1', status: 'hadir' });
	const recent = await getRecentAttendance(db, DEMO_CLUB_ID);
	assert.deepEqual(
		recent.map((r) => [r.sessionId, r.present, r.total]),
		[
			['s1', 12, 14],
			['p1', 9, 12],
			['p2', 15, 16],
			['p3', 8, 14],
			['p4', 11, 12]
		]
	);
	assert.deepEqual(await getRecentAttendance(db, OTHER), []);
});

test('kehadiran terakhir: izin, sakit, dan alpa tidak dihitung hadir', async () => {
	await db.insert(s.attendances).values([
		{ sessionId: 's3', athleteId: 'basket-1', status: 'hadir' },
		{ sessionId: 's3', athleteId: 'basket-2', status: 'izin' },
		{ sessionId: 's3', athleteId: 'basket-3', status: 'sakit' },
		{ sessionId: 's3', athleteId: 'basket-4', status: 'alpa' }
	]);
	const [latest] = await getRecentAttendance(db, DEMO_CLUB_ID);
	assert.deepEqual([latest.sessionId, latest.present, latest.total], ['s3', 1, 4]);
});

test('agregat: isinya sama dengan tiap bagian, klub baru serba kosong', async () => {
	assert.deepEqual(await getDashboardSummary(db, DEMO_CLUB_ID, today), {
		todaySessions: await getTodaySessions(db, DEMO_CLUB_ID, today),
		recentAttendance: await getRecentAttendance(db, DEMO_CLUB_ID),
		unpaidInvoices: await getUnpaidInvoices(db, DEMO_CLUB_ID),
		activeTeams: await getActiveTeams(db, DEMO_CLUB_ID)
	});
	await db.insert(s.clubs).values({ id: 'baru', name: 'Baru', sportType: 'voli', city: 'Solo' });
	assert.deepEqual(await getDashboardSummary(db, 'baru', today), {
		todaySessions: [],
		recentAttendance: [],
		unpaidInvoices: [],
		activeTeams: []
	});
});
