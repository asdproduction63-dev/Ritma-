import assert from 'node:assert/strict';
import { before, test } from 'node:test';
import { eq } from 'drizzle-orm';
import { findCoach } from './access.ts';
import { openLocalDatabase } from './db/local.ts';
import * as s from './db/schema.ts';
import {
	acceptInvitation,
	findInvitation,
	getCoachAccount,
	inviteCoach,
	revokeCoach
} from './undangan.ts';

const db = await openLocalDatabase();
const invite = async (coachId: string, clubId = 'merah') => {
	const token = await inviteCoach(db, clubId, coachId, null);
	assert.ok(token);
	return token;
};

before(async () => {
	for (const id of ['merah', 'biru']) {
		await db.insert(s.clubs).values({ id, name: id, sportType: 'futsal', city: 'X' });
	}
	await db.insert(s.users).values(
		['ani', 'budi', 'cici'].map((id) => ({ id, name: id, email: `${id}@example.com` }))
	);
	await db.insert(s.coaches).values(
		['satu', 'dua', 'tiga'].map((id) => ({ id, clubId: 'merah', name: id }))
	);
});

test('token hanya disimpan sebagai hash, tautan baru mematikan yang lama', async () => {
	const old = await invite('satu');
	const fresh = await invite('satu');
	const [row] = await db.select().from(s.coachInvitations);
	assert.ok(!JSON.stringify(row).includes(fresh));
	assert.equal(await findInvitation(db, old), undefined);
	assert.equal((await findInvitation(db, fresh))?.clubName, 'merah');
	assert.equal(await findInvitation(db, row.tokenHash), undefined);
});

test('satu tautan hanya untuk satu akun, walau dibuka bersamaan', async () => {
	const token = await invite('satu');
	const results = await Promise.all([
		acceptInvitation(db, token, 'ani'),
		acceptInvitation(db, token, 'budi')
	]);
	assert.deepEqual(results.toSorted(), ['diterima', 'tidak-berlaku']);
	assert.equal(await db.$count(s.clubMembers), 1);
	assert.equal(await inviteCoach(db, 'merah', 'satu', null), null);
});

test('akun yang sudah menjadi pelatih tidak bisa mengambil pelatih lain', async () => {
	const [{ userId }] = await db.select().from(s.coaches).where(eq(s.coaches.id, 'satu'));
	assert.ok(userId);
	const token = await invite('dua');
	assert.equal(await acceptInvitation(db, token, userId), 'sudah-pelatih');
	assert.ok(await findInvitation(db, token));
});

test('kedaluwarsa, pelatih nonaktif, dan klub lain ditolak', async () => {
	const token = await invite('tiga');
	await db.update(s.coaches).set({ isActive: false }).where(eq(s.coaches.id, 'tiga'));
	assert.equal(await acceptInvitation(db, token, 'cici'), 'tidak-berlaku');
	assert.equal(await inviteCoach(db, 'merah', 'tiga', null), null);
	await db.update(s.coaches).set({ isActive: true }).where(eq(s.coaches.id, 'tiga'));
	await db.update(s.coachInvitations).set({ expiresAt: new Date(Date.now() - 1000) });
	assert.equal(await acceptInvitation(db, token, 'cici'), 'tidak-berlaku');

	assert.equal(await inviteCoach(db, 'biru', 'tiga', null), null);
	assert.equal(await getCoachAccount(db, 'biru', 'tiga'), undefined);
});

test('akses hilang saat dinonaktifkan atau dicabut, dan bisa diundang lagi', async () => {
	assert.equal(await acceptInvitation(db, await invite('tiga'), 'cici'), 'diterima');
	assert.equal((await findCoach(db, 'cici'))?.id, 'tiga');

	await db.update(s.coaches).set({ isActive: false }).where(eq(s.coaches.id, 'tiga'));
	assert.equal(await findCoach(db, 'cici'), undefined);
	await db.update(s.coaches).set({ isActive: true }).where(eq(s.coaches.id, 'tiga'));

	await revokeCoach(db, 'biru', 'tiga');
	assert.ok(await findCoach(db, 'cici'), 'klub lain tidak bisa mencabut');
	await revokeCoach(db, 'merah', 'tiga');
	assert.equal(await findCoach(db, 'cici'), undefined);
	assert.equal(await acceptInvitation(db, await invite('tiga'), 'cici'), 'diterima');
	assert.equal((await findCoach(db, 'cici'))?.id, 'tiga');
});
