import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { PGlite } from '@electric-sql/pglite';
import { eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/pglite';
import { migrate } from 'drizzle-orm/pglite/migrator';
import { statusFor } from '../../billing.ts';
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

test('tagihan: satu per anak per bulan, pembayaran tidak melebihi nominal', async () => {
	const invoice = { clubId, athleteId, periodYear: 2025, periodMonth: 3, amount: 100, dueDate: '2025-03-10' };
	await db.insert(s.invoices).values(invoice);
	await assert.rejects(db.insert(s.invoices).values(invoice), sqlState('23505'));
	await db.insert(s.invoices).values({ ...invoice, periodMonth: 4, paidAmount: 100, status: 'lunas' });
	await assert.rejects(
		db.insert(s.invoices).values({ ...invoice, periodMonth: 5, paidAmount: 101, status: 'lunas' }),
		sqlState('23514')
	);
});

test('anak yang punya tagihan tidak bisa terhapus', async () => {
	await assert.rejects(db.delete(s.athletes), sqlState('23503'));
});

test('pembayaran: nominal dan cara bayar diperiksa, tagihan yang sudah dibayar tidak bisa dihapus', async () => {
	const [invoice] = await db
		.insert(s.invoices)
		.values({ clubId, athleteId, periodYear: 2024, periodMonth: 1, amount: 100, dueDate: '2024-01-10' })
		.returning();
	const payment = { invoiceId: invoice.id, amount: 50, paidAt: '2024-01-09', method: 'tunai' } as const;
	await assert.rejects(db.insert(s.payments).values({ ...payment, amount: 0 }), sqlState('23514'));
	await assert.rejects(
		db.insert(s.payments).values({ ...payment, method: 'cek' as 'tunai' }),
		sqlState('23514')
	);
	const [saved] = await db.insert(s.payments).values(payment).returning();
	assert.deepEqual([saved.paidAt, saved.proofUrl, saved.note], ['2024-01-09', null, null]);
	await assert.rejects(db.delete(s.invoices).where(eq(s.invoices.id, invoice.id)), sqlState('23503'));
});

test('status tagihan harus sesuai jumlah yang dibayar, sama dengan rumus statusFor', async () => {
	const statuses = ['belum_bayar', 'sebagian', 'lunas'] as const;
	const invoice = { clubId, athleteId, periodYear: 2023, amount: 100, dueDate: '2023-01-10' };
	for (const [i, paidAmount] of [0, 1, 99, 100].entries()) {
		for (const status of statuses) {
			const insert = db
				.insert(s.invoices)
				.values({ ...invoice, periodMonth: i + 1, paidAmount, status });
			if (status === statusFor(100, paidAmount)) await insert;
			else await assert.rejects(insert, sqlState('23514'), `${paidAmount} ${status}`);
		}
	}
});

test('rapor: satu per anak per bulan, satu nilai 1 sampai 5 per aspek, nilai ikut terhapus', async () => {
	const report = { clubId, athleteId, periodYear: 2026, periodMonth: 12, level: 'Level 1' };
	const [{ id: assessmentId }] = await db.insert(s.assessments).values(report).returning();
	await assert.rejects(db.insert(s.assessments).values(report), sqlState('23505'));
	await assert.rejects(
		db.insert(s.assessments).values({ ...report, periodMonth: 13 }),
		sqlState('23514')
	);
	const item = { assessmentId, aspect: 'teknik', score: 5 };
	await db.insert(s.assessmentItems).values(item);
	await assert.rejects(db.insert(s.assessmentItems).values(item), sqlState('23505'));
	for (const score of [0, 6]) {
		await assert.rejects(
			db.insert(s.assessmentItems).values({ ...item, aspect: 'disiplin', score }),
			sqlState('23514')
		);
	}
	await db.delete(s.assessments).where(eq(s.assessments.id, assessmentId));
	assert.equal(await db.$count(s.assessmentItems), 0);
});

test('undangan orang tua: satu per wali, ikut terhapus bersama walinya', async () => {
	const [{ id: guardianId }] = await db
		.insert(s.athleteGuardians)
		.values({ athleteId, name: 'Wali Uji', relation: 'wali' })
		.returning();
	const invitation = { guardianId, tokenHash: 'a', expiresAt: new Date() };
	await db.insert(s.guardianInvitations).values(invitation);
	await assert.rejects(
		db.insert(s.guardianInvitations).values({ ...invitation, tokenHash: 'b' }),
		sqlState('23505')
	);
	await db.delete(s.athleteGuardians).where(eq(s.athleteGuardians.id, guardianId));
	assert.equal(await db.$count(s.guardianInvitations), 0);
});
