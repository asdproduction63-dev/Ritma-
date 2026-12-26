import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createAuth, IP_HEADER } from './auth.ts';
import { openLocalDatabase } from './db/local.ts';
import * as s from './db/schema.ts';
import { createPasswordReset, isResetValid, resetPassword } from './sandi.ts';

const origin = 'https://ritma.test';
const db = await openLocalDatabase();
const auth = createAuth(db, { origin, secret: 'rahasia-untuk-tes-saja-0123456789' });
const post = async (path: string, body: object) =>
	auth.handler(
		new Request(`${origin}/api/auth${path}`, {
			method: 'POST',
			headers: { 'content-type': 'application/json', origin, [IP_HEADER]: '10.0.0.1' },
			body: JSON.stringify(body)
		})
	);
const signIn = async (email: string, password: string) =>
	(await post('/sign-in/email', { email, password })).status;

await db.insert(s.clubs).values(
	['merah', 'biru'].map((id) => ({ id, name: id, sportType: 'futsal', city: 'X' }))
);
async function member(name: string, ...clubs: string[]) {
	const email = `${name}@example.com`;
	const response = await post('/sign-up/email', { name, email, password: 'sandi-lama' });
	const { user } = await response.json();
	for (const clubId of clubs) {
		await db.insert(s.clubMembers).values({ clubId, userId: user.id, role: 'coach' });
	}
	return { id: user.id as string, email };
}

test('tautan mengganti kata sandi sekali saja dan mengeluarkan semua perangkat', async () => {
	const { id, email } = await member('ani', 'merah');
	const other = await member('budi', 'merah');
	const old = await createPasswordReset(db, 'merah', id);
	const token = await createPasswordReset(db, 'merah', id);
	assert.ok(old && token);
	assert.equal(await isResetValid(db, old), false);
	assert.equal(await isResetValid(db, token), true);
	assert.doesNotMatch(JSON.stringify(await db.select().from(s.authVerifications)), new RegExp(token));

	const results = await Promise.all([
		resetPassword(db, token, 'sandi-baru'),
		resetPassword(db, token, 'sandi-lain')
	]);
	assert.deepEqual(results.toSorted(), [false, true]);
	const users = (await db.select().from(s.authSessions)).map((x) => x.userId);
	assert.deepEqual(users, [other.id]);
	assert.equal(await signIn(email, 'sandi-lama'), 401);
	assert.equal(await signIn(email, results[0] ? 'sandi-baru' : 'sandi-lain'), 200);
	assert.equal(await signIn(other.email, 'sandi-lama'), 200);
});

test('ditolak: klub lain, akun di dua klub, akses dicabut, kedaluwarsa', async () => {
	const { id } = await member('cici', 'merah');
	assert.equal(await createPasswordReset(db, 'biru', id), null);
	const both = await member('dodi', 'merah', 'biru');
	assert.equal(await createPasswordReset(db, 'merah', both.id), null);

	const token = await createPasswordReset(db, 'merah', id);
	assert.ok(token);
	await db.insert(s.clubMembers).values({ clubId: 'biru', userId: id, role: 'parent' });
	assert.equal(await isResetValid(db, token), false);
	assert.equal(await resetPassword(db, token, 'sandi-baru'), false);

	const late = await member('edi', 'merah');
	const expired = await createPasswordReset(db, 'merah', late.id);
	assert.ok(expired);
	await db.update(s.authVerifications).set({ expiresAt: new Date(0) });
	assert.equal(await resetPassword(db, expired, 'sandi-baru'), false);
	await db.update(s.clubMembers).set({ status: 'nonaktif' });
	assert.equal(await createPasswordReset(db, 'merah', late.id), null);
});
