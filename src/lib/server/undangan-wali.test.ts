import assert from 'node:assert/strict';
import { before, test } from 'node:test';
import { eq } from 'drizzle-orm';
import { findChildren } from './access.ts';
import { openLocalDatabase } from './db/local.ts';
import * as s from './db/schema.ts';
import {
	acceptGuardianInvitation as accept,
	findGuardianInvitation,
	getGuardianAccounts,
	inviteGuardian,
	revokeGuardian
} from './undangan-wali.ts';
import { findInvitation } from './undangan.ts';

const db = await openLocalDatabase();
/** Wali `w-<anak>` milik anak `<anak>`. */
const invite = async (child: string) => {
	const token = await inviteGuardian(db, 'merah', child, `w-${child}`, null);
	assert.ok(token);
	return token;
};
const childrenOf = async (userId: string) => (await findChildren(db, userId)).map((c) => c.id);

before(async () => {
	for (const id of ['merah', 'biru']) {
		await db.insert(s.clubs).values({ id, name: id, sportType: 'futsal', city: 'X' });
	}
	await db.insert(s.users).values(
		['ani', 'budi'].map((id) => ({ id, name: id, email: `${id}@example.com` }))
	);
	for (const id of ['kakak', 'adik', 'teman']) {
		await db.insert(s.athletes).values({
			id,
			clubId: 'merah',
			fullName: id,
			birthDate: '2015-01-01',
			gender: 'L',
			joinedAt: '2026-01-01'
		});
		await db
			.insert(s.athleteGuardians)
			.values({ id: `w-${id}`, athleteId: id, name: `Wali ${id}`, relation: 'ibu' });
	}
});

test('token hanya disimpan sebagai hash, tautan baru mematikan yang lama', async () => {
	const old = await invite('kakak');
	const fresh = await invite('kakak');
	const [row] = await db.select().from(s.guardianInvitations);
	assert.ok(!JSON.stringify(row).includes(fresh));
	assert.equal(await findGuardianInvitation(db, old), undefined);
	assert.equal((await findGuardianInvitation(db, fresh))?.childName, 'kakak');
	assert.equal(await findInvitation(db, fresh), undefined, 'bukan undangan pelatih');
});

test('hanya wali milik anak dan klub itu yang bisa diundang', async () => {
	assert.equal(await inviteGuardian(db, 'biru', 'kakak', 'w-kakak', null), null);
	assert.equal(await inviteGuardian(db, 'merah', 'adik', 'w-kakak', null), null);
	assert.equal(await getGuardianAccounts(db, 'biru', 'kakak'), undefined);
});

test('satu tautan untuk satu akun, dan hanya membuka anak yang diundang', async () => {
	const token = await invite('kakak');
	const results = await Promise.all([accept(db, token, 'ani'), accept(db, token, 'budi')]);
	assert.deepEqual(results.toSorted(), ['diterima', 'tidak-berlaku']);
	const winner = results[0] === 'diterima' ? 'ani' : 'budi';
	const loser = winner === 'ani' ? 'budi' : 'ani';
	assert.deepEqual([await childrenOf(winner), await childrenOf(loser)], [['kakak'], []]);
	assert.equal(await inviteGuardian(db, 'merah', 'kakak', 'w-kakak', null), null);
	await revokeGuardian(db, 'merah', 'kakak', 'w-kakak');
	assert.deepEqual(await childrenOf(winner), []);
});

test('satu akun untuk beberapa anak, akses dicabut per anak', async () => {
	assert.equal(await accept(db, await invite('kakak'), 'ani'), 'diterima');
	assert.equal(await accept(db, await invite('adik'), 'ani'), 'diterima');
	assert.deepEqual(await childrenOf('ani'), ['adik', 'kakak']);

	await revokeGuardian(db, 'biru', 'kakak', 'w-kakak');
	await revokeGuardian(db, 'merah', 'adik', 'w-kakak');
	assert.equal((await childrenOf('ani')).length, 2, 'klub atau anak lain tidak bisa mencabut');
	await revokeGuardian(db, 'merah', 'kakak', 'w-kakak');
	assert.deepEqual(await childrenOf('ani'), ['adik']);
	await revokeGuardian(db, 'merah', 'adik', 'w-adik');
	const [member] = await db.select().from(s.clubMembers).where(eq(s.clubMembers.userId, 'ani'));
	assert.equal(member.status, 'nonaktif');
	assert.equal(await accept(db, await invite('adik'), 'ani'), 'diterima');
	assert.deepEqual(await childrenOf('ani'), ['adik']);
});

test('tautan kedaluwarsa ditolak', async () => {
	const token = await invite('teman');
	await db.update(s.guardianInvitations).set({ expiresAt: new Date(Date.now() - 1000) });
	assert.equal(await accept(db, token, 'budi'), 'tidak-berlaku');
	assert.deepEqual(await childrenOf('budi'), []);
});
