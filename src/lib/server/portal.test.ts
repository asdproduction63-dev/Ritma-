import assert from 'node:assert/strict';
import { before, test } from 'node:test';
import { eq } from 'drizzle-orm';
import { addDays } from '../format.ts';
import { openLocalDatabase } from './db/local.ts';
import * as s from './db/schema.ts';
import { DEMO_CLUB_ID, seedDemo } from './db/seed.ts';
import { countAttendance } from '../parent.ts';
import { getChildFacts, getChildInvoices, getChildSchedule } from './portal.ts';

const today = '2026-12-23';
const db = await openLocalDatabase();
const child = { id: 'u10-1', clubId: DEMO_CLUB_ID };

before(() => seedDemo(db, today));

test('latihan berikutnya: sesi hari ini tampil sampai jam selesai', async () => {
	const at = async (time: string) => (await getChildFacts(db, child, today, time)).nextSession;
	assert.deepEqual([(await at('08:29'))?.date, (await at('08:29'))?.startTime], [today, '07:00']);
	assert.equal((await at('08:30'))?.date, addDays(today, 2));
});

test('kartu anak: umur, pembina kelompok, dan level dari data anak', async () => {
	const set = (values: { currentLevel?: string | null; teamId?: string | null }) =>
		db.update(s.athletes).set(values).where(eq(s.athletes.id, 'u10-4'));
	const card = () => getChildFacts(db, { ...child, id: 'u10-4' }, today, '06:00');
	await set({ currentLevel: 'Level 3' });
	const { birthDate, coachName, level } = await card();
	assert.match(birthDate ?? '', /^\d{4}-/);
	assert.deepEqual([coachName, level], ['Pelatih A', 'Level 3']);
	await set({ teamId: null });
	assert.equal((await card()).coachName, null);
	await set({ teamId: 'u10', currentLevel: null });
});

test('kehadiran dan tagihan dihitung hanya untuk anak itu', async () => {
	const { attendance, openInvoices } = await getChildFacts(db, child, today, '06:00');
	const own = await db.$count(s.attendances, eq(s.attendances.athleteId, child.id));
	assert.ok(own > 0);
	assert.equal(attendance.total, own);
	const later = await getChildFacts(db, child, addDays(today, 60), '06:00');
	assert.deepEqual(later.attendance, { total: 0, present: 0 });
	assert.deepEqual(openInvoices, { count: 1, amount: 100_000, dueDate: addDays(today, -13) });
	const paid = await getChildFacts(db, { ...child, id: 'u10-3' }, today, '06:00');
	assert.equal(paid.openInvoices, null);
});

test('klub yang salah tidak membuka data apa pun', async () => {
	assert.deepEqual(await getChildFacts(db, { ...child, clubId: 'lain' }, today, '06:00'), {
		isActive: false,
		birthDate: null,
		coachName: null,
		level: null,
		nextSession: null,
		attendance: { total: 0, present: 0 },
		openInvoices: null
	});
});

test('anak nonaktif: tanpa jadwal, tagihannya tetap terlihat', async () => {
	await db.update(s.athletes).set({ status: 'nonaktif' }).where(eq(s.athletes.id, child.id));
	const facts = await getChildFacts(db, child, today, '06:00');
	await db.update(s.athletes).set({ status: 'aktif' }).where(eq(s.athletes.id, child.id));
	assert.equal(facts.isActive, false);
	assert.equal(facts.nextSession, null);
	assert.equal(facts.openInvoices?.count, 1);
});

test('jadwal terdekat lebih dulu, riwayat terbaru lebih dulu, hanya milik anak itu', async () => {
	const { upcoming, attended } = await getChildSchedule(db, child, today, '12:00');
	assert.deepEqual(upcoming.map((x) => x.date), [addDays(today, 2), addDays(today, 7)]);
	assert.deepEqual(attended.map((x) => x.date), [0, -3, -8].map((d) => addDays(today, d)));
	const total = countAttendance(attended).reduce((sum, x) => sum + x.count, 0);
	assert.equal(total, attended.length);
	assert.deepEqual(await getChildSchedule(db, { ...child, clubId: 'lain' }, today, '12:00'), {
		upcoming: [],
		attended: []
	});
});

test('riwayat kehadiran tetap ada setelah anak pindah kelompok', async () => {
	const move = (teamId: string) =>
		db.update(s.athletes).set({ teamId }).where(eq(s.athletes.id, child.id));
	await move('u13');
	const { upcoming, attended } = await getChildSchedule(db, child, today, '12:00');
	await move('u10');
	assert.equal(attended.length, 3);
	assert.ok(upcoming.every((x) => x.teamName === 'U-13 Futsal'));
});

test('tagihan: hanya milik anak itu, terbaru dulu, tanpa catatan pengurus', async () => {
	await db.insert(s.invoices).values({
		clubId: DEMO_CLUB_ID,
		athleteId: child.id,
		periodMonth: 1,
		periodYear: 2027,
		amount: 150_000,
		dueDate: '2027-01-10',
		note: 'catatan dalam'
	});
	const invoices = await getChildInvoices(db, child);
	assert.deepEqual(
		invoices.map((i) => [i.periodYear, i.periodMonth, i.payments.map((p) => p.amount)]),
		[
			[2027, 1, []],
			[2026, 12, [50_000]]
		]
	);
	assert.ok(!JSON.stringify(invoices).includes('catatan dalam'));
	assert.deepEqual(await getChildInvoices(db, { ...child, clubId: 'lain' }), []);
});
