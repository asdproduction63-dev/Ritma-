import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { PGlite } from '@electric-sql/pglite';
import { drizzle } from 'drizzle-orm/pglite';
import { migrate } from 'drizzle-orm/pglite/migrator';
import * as s from './schema.ts';

const client = new PGlite();
const db = drizzle(client, { casing: 'snake_case' });
let clubId: string, teamId: string, athleteId: string, sessionId: string;

before(async () => {
	await migrate(db, { migrationsFolder: 'drizzle' });
	[{ id: clubId }] = await db
		.insert(s.clubs)
		.values({ name: 'Klub Uji', sportType: 'futsal', city: 'Bandung' })
		.returning();
	[{ id: teamId }] = await db.insert(s.teams).values({ clubId, name: 'U-10' }).returning();
	[{ id: athleteId }] = await db
		.insert(s.athletes)
		.values({
			clubId,
			teamId,
			fullName: 'Anak Uji',
			birthDate: '2016-05-01',
			gender: 'L',
			joinedAt: '2026-01-01'
		})
		.returning();
	[{ id: sessionId }] = await db
		.insert(s.trainingSessions)
		.values({ clubId, teamId, title: 'Latihan', date: '2026-12-23', startTime: '07:00', endTime: '08:30' })
		.returning();
});
after(() => client.close());

/** Drizzle membungkus galat Postgres di `cause`, kode SQLSTATE ada di sana. */
const sqlState = (code: string) => (error: Error) =>
	(error.cause as { code?: string } | undefined)?.code === code;

test('migrasi aman dijalankan ulang', () => migrate(db, { migrationsFolder: 'drizzle' }));

test('nilai bawaan dan tanggal tersimpan apa adanya', async () => {
	const [invoice] = await db
		.insert(s.invoices)
		.values({ clubId, athleteId, periodMonth: 12, periodYear: 2026, amount: 150_000, dueDate: '2026-12-10' })
		.returning();
	assert.equal(invoice.status, 'belum_bayar');
	assert.equal(invoice.paidAmount, 0);
	assert.equal(invoice.dueDate, '2026-12-10');
});

test('satu anak hanya punya satu status per sesi', async () => {
	await db.insert(s.attendances).values({ sessionId, athleteId, status: 'hadir' });
	await assert.rejects(
		db.insert(s.attendances).values({ sessionId, athleteId, status: 'izin' }),
		sqlState('23505')
	);
});

test('database menolak nilai di luar aturan', async () => {
	const invoice = { clubId, athleteId, periodYear: 2026, amount: 1, dueDate: '2026-12-10' };
	await assert.rejects(
		db.insert(s.invoices).values({ ...invoice, periodMonth: 13 }),
		sqlState('23514')
	);
	const session = { clubId, teamId, title: 'X', date: '2026-12-23' };
	for (const [startTime, endTime] of [['09:00', '08:00'], ['7:00', '08:00'], ['24:00', '25:00']]) {
		await assert.rejects(
			db.insert(s.trainingSessions).values({ ...session, startTime, endTime }),
			sqlState('23514')
		);
	}
});

test('anak yang punya tagihan tidak bisa terhapus', async () => {
	await assert.rejects(db.delete(s.athletes), sqlState('23503'));
});
