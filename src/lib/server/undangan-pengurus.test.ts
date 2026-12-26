import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isClubAdmin } from './access.ts';
import { openLocalDatabase } from './db/local.ts';
import * as s from './db/schema.ts';
import {
	acceptAdminInvitation,
	cancelAdminInvitation,
	findAdminInvitation,
	getClubAccess,
	inviteAdmin,
	promoteCoach,
	revokeAdmin
} from './undangan-pengurus.ts';

const db = await openLocalDatabase();
await db.insert(s.clubs).values(
	['merah', 'biru'].map((id) => ({ id, name: id, sportType: 'futsal', city: 'X' }))
);
await db.insert(s.users).values(
	['ani', 'budi', 'cici'].map((id) => ({ id, name: id, email: `${id}@example.com` }))
);
await db.insert(s.clubMembers).values({ clubId: 'biru', userId: 'cici', role: 'admin' });
const invite = (name: string) => inviteAdmin(db, 'merah', { name, phone: null }, null);

test('satu tautan menjadikan satu akun pengurus klub itu saja', async () => {
	const token = await invite('Ani');
	const [row] = await db.select().from(s.adminInvitations);
	assert.ok(!JSON.stringify(row).includes(token));
	assert.equal((await findAdminInvitation(db, token))?.clubName, 'merah');
	const results = await Promise.all([
		acceptAdminInvitation(db, token, 'ani'),
		acceptAdminInvitation(db, token, 'budi')
	]);
	assert.deepEqual(results.toSorted(), ['diterima', 'tidak-berlaku']);
	const winner = results[0] === 'diterima' ? 'ani' : 'budi';
	assert.equal(await isClubAdmin(db, winner, 'merah'), true);
	assert.equal(await isClubAdmin(db, winner, 'biru'), false);
	assert.deepEqual((await getClubAccess(db, 'merah')).admins.map((a) => a.userId), [winner]);
});

test('pengurus klub lain ditolak dan tautannya tetap berlaku', async () => {
	const token = await invite('Cici');
	assert.equal(await acceptAdminInvitation(db, token, 'cici'), 'sudah-pengurus');
	assert.ok(await findAdminInvitation(db, token));
});

test('dibatalkan hanya oleh klubnya sendiri, yang kedaluwarsa tidak berlaku', async () => {
	await db.delete(s.adminInvitations);
	const token = await invite('Dodi');
	const [{ id }] = (await getClubAccess(db, 'merah')).invitations;
	assert.deepEqual((await getClubAccess(db, 'biru')).invitations, []);
	await cancelAdminInvitation(db, 'biru', id);
	assert.ok(await findAdminInvitation(db, token));
	await cancelAdminInvitation(db, 'merah', id);
	assert.equal(await findAdminInvitation(db, token), undefined);

	const late = await invite('Edi');
	await db.update(s.adminInvitations).set({ expiresAt: new Date(0) });
	assert.equal(await findAdminInvitation(db, late), undefined);
	assert.deepEqual((await getClubAccess(db, 'merah')).invitations, []);
});

test('pelatih dan wali aktif klub ini, dengan email bila sudah punya akun', async () => {
	await db.insert(s.coaches).values([
		{ id: 'belum', clubId: 'merah', name: 'A' },
		{ id: 'punya', clubId: 'merah', name: 'B', userId: 'ani' },
		{ id: 'nonaktif', clubId: 'merah', name: 'C', isActive: false },
		{ id: 'lain', clubId: 'biru', name: 'D' }
	]);
	const child = { birthDate: '2015-01-01', gender: 'L' as const, joinedAt: '2026-01-01' };
	await db.insert(s.athletes).values([
		{ ...child, id: 'anak', clubId: 'merah', fullName: 'Anak' },
		{ ...child, id: 'anak-biru', clubId: 'biru', fullName: 'Anak' }
	]);
	const guardian = { name: 'W', relation: 'ibu' as const };
	await db.insert(s.athleteGuardians).values([
		{ ...guardian, id: 'wali', athleteId: 'anak' },
		{ ...guardian, id: 'wali-akun', athleteId: 'anak', userId: 'budi' },
		{ ...guardian, id: 'wali-biru', athleteId: 'anak-biru' }
	]);
	const access = await getClubAccess(db, 'merah');
	assert.deepEqual(access.coaches.map((c) => [c.id, c.email]), [
		['belum', null],
		['punya', 'ani@example.com']
	]);
	assert.deepEqual(access.guardians.map((g) => [g.id, g.email]), [
		['wali', null],
		['wali-akun', 'budi@example.com']
	]);
});

test('pelatih berakun bisa dijadikan pengurus, yang lain ditolak', async () => {
	await db.delete(s.clubMembers);
	assert.equal(await promoteCoach(db, 'merah', 'belum'), false);
	assert.equal(await promoteCoach(db, 'biru', 'punya'), false);
	assert.equal(await promoteCoach(db, 'merah', 'punya'), true);
	assert.equal(await isClubAdmin(db, 'ani', 'merah'), true);
	assert.equal(await promoteCoach(db, 'merah', 'punya'), false);
});

test('cabut pengurus: bukan diri sendiri, bukan klub lain, dan tidak pernah habis', async () => {
	await db.insert(s.clubMembers).values([
		{ clubId: 'merah', userId: 'budi', role: 'admin' },
		{ clubId: 'biru', userId: 'cici', role: 'admin' }
	]);
	assert.equal(await revokeAdmin(db, 'merah', 'ani', 'ani'), false);
	assert.equal(await revokeAdmin(db, 'merah', 'ani', 'cici'), false);
	assert.equal(await revokeAdmin(db, 'merah', 'cici', 'ani'), false);
	const results = await Promise.all([
		revokeAdmin(db, 'merah', 'ani', 'budi'),
		revokeAdmin(db, 'merah', 'budi', 'ani')
	]);
	assert.deepEqual(results.toSorted(), [false, true]);
	assert.equal((await getClubAccess(db, 'merah')).admins.length, 1);
	assert.equal(await isClubAdmin(db, 'cici', 'biru'), true);
});
