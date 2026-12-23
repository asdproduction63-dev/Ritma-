import assert from 'node:assert/strict';
import { before, test } from 'node:test';
import { eq } from 'drizzle-orm';
import { addDays } from '../format.ts';
import { openLocalDatabase } from './db/local.ts';
import * as s from './db/schema.ts';
import { DEMO_ADMIN_ID, DEMO_CLUB_ID, seedDemo } from './db/seed.ts';
import { createSession, getCoachOptions, getSession, getTeamOptions, listSessions } from './jadwal.ts';

const today = '2026-12-23';
const OTHER = 'klub-lain';
const db = await openLocalDatabase();
const list = (from: number, to: number, teamId?: string) =>
	listSessions(db, DEMO_CLUB_ID, { from: addDays(today, from), to: addDays(today, to), teamId });

before(async () => {
	await seedDemo(db, today);
	await db.insert(s.clubs).values({ id: OTHER, name: 'Lain', sportType: 'voli', city: 'Medan' });
	await db.insert(s.teams).values({ id: 'voli', clubId: OTHER, name: 'Voli' });
	await db.insert(s.trainingSessions).values({
		id: 'asing',
		clubId: OTHER,
		teamId: 'voli',
		title: 'Servis',
		date: today,
		startTime: '06:00',
		endTime: '07:00'
	});
});

test('daftar jadwal: rentang tanggal ikut kedua ujungnya, urut waktu', async () => {
	assert.deepEqual(
		(await list(-2, 0)).map((x) => x.id),
		['p2', 'p1', 's1', 's2', 's3']
	);
	assert.deepEqual(
		(await list(1, 7)).map((x) => x.id),
		['n1', 'n2', 'n3', 'n4']
	);
	assert.deepEqual(await list(1, 1), []);
});

test('daftar jadwal: saringan kelompok, kelompok klub lain tidak bocor', async () => {
	assert.deepEqual(
		(await list(-7, 0, 'u10')).map((x) => x.id),
		['p3', 's1']
	);
	assert.deepEqual(await list(-7, 0, 'voli'), []);
});

test('jumlah anak: sesi terabsen memakai catatan, sesi lain memakai isi kelompok', async () => {
	await db.update(s.athletes).set({ status: 'nonaktif' }).where(eq(s.athletes.teamId, 'u10'));
	const [s1, s2] = await list(0, 0);
	await db.update(s.athletes).set({ status: 'aktif' }).where(eq(s.athletes.teamId, 'u10'));
	assert.deepEqual([s1.attendanceRecorded, s1.presentCount, s1.athleteCount], [true, 12, 14]);
	assert.deepEqual([s2.attendanceRecorded, s2.presentCount, s2.athleteCount], [false, null, 16]);
});

test('detail jadwal hanya untuk klub pemiliknya', async () => {
	const session = await getSession(db, DEMO_CLUB_ID, 's1');
	assert.deepEqual(session, (await list(0, 0))[0]);
	assert.equal(await getSession(db, DEMO_CLUB_ID, 'asing'), undefined);
	const other = await getSession(db, OTHER, 'asing');
	assert.deepEqual([other?.coachName, other?.athleteCount], [null, 0]);
});

test('pilihan kelompok dan pelatih: hanya yang aktif di klub ini', async () => {
	await db.insert(s.teams).values({ clubId: DEMO_CLUB_ID, name: 'Bubar', isActive: false });
	await db.insert(s.coaches).values({ clubId: DEMO_CLUB_ID, name: 'Mantan', isActive: false });
	assert.deepEqual(
		(await getTeamOptions(db, DEMO_CLUB_ID)).map((t) => [t.id, t.coachId]),
		[['basket', 'pelatih-c'], ['u10', 'pelatih-a'], ['u13', 'pelatih-b']]
	);
	assert.equal((await getCoachOptions(db, DEMO_CLUB_ID)).length, 3);
	assert.deepEqual(await getCoachOptions(db, OTHER), []);
});

const input = {
	teamId: 'u10',
	coachId: '',
	title: '  Latihan baru ',
	date: '2026-12-30',
	startTime: '07:00',
	endTime: '08:00',
	location: '',
	note: ''
};
const create = (patch: Partial<typeof input>) =>
	createSession(db, DEMO_CLUB_ID, DEMO_ADMIN_ID, { ...input, ...patch });

test('membuat jadwal: tersimpan rapi dan mencatat pembuatnya', async () => {
	const { id } = await create({});
	assert.ok(id);
	const [row] = await db.select().from(s.trainingSessions).where(eq(s.trainingSessions.id, id));
	assert.deepEqual(
		[row.clubId, row.title, row.coachId, row.location, row.note, row.createdBy],
		[DEMO_CLUB_ID, 'Latihan baru', null, null, null, DEMO_ADMIN_ID]
	);
	assert.equal((await getSession(db, DEMO_CLUB_ID, id))?.athleteCount, 14);
});

test('membuat jadwal: isian salah dan milik klub lain ditolak tanpa menyimpan', async () => {
	await db.insert(s.coaches).values({ id: 'pelatih-lain', clubId: OTHER, name: 'Lain' });
	const [bubar] = await db.select().from(s.teams).where(eq(s.teams.name, 'Bubar'));
	const before = await db.$count(s.trainingSessions);
	const fields = async (patch: Partial<typeof input>) =>
		Object.keys((await create(patch)).errors ?? {});
	assert.deepEqual(await fields({ teamId: 'voli', coachId: 'pelatih-lain' }), ['teamId', 'coachId']);
	assert.deepEqual(await fields({ teamId: bubar.id }), ['teamId']);
	assert.deepEqual(await fields({ endTime: '06:00' }), ['endTime']);
	assert.deepEqual(await fields({ title: ' ', date: '2026-02-30' }), ['title', 'date']);
	assert.equal(await db.$count(s.trainingSessions), before);
});
