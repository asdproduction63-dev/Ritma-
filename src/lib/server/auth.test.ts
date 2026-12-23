import assert from 'node:assert/strict';
import { test } from 'node:test';
import { eq } from 'drizzle-orm';
import { findAdminClub } from './access.ts';
import { createAuth, IP_HEADER } from './auth.ts';
import { openLocalDatabase } from './db/local.ts';
import * as s from './db/schema.ts';
import { createFirstClub } from './klub.ts';

const origin = 'https://ritma.test';
const db = await openLocalDatabase();
const auth = createAuth(db, { origin, secret: 'rahasia-untuk-tes-saja-0123456789' });
const account = { name: 'Ani', email: 'ani@example.com', password: 'kata-sandi-uji' };

const post = (path: string, body: object, ip = '10.0.0.1', cookie = '') =>
	auth.handler(
		new Request(`${origin}/api/auth${path}`, {
			method: 'POST',
			headers: { 'content-type': 'application/json', origin, cookie, [IP_HEADER]: ip },
			body: JSON.stringify(body)
		})
	);
const cookieOf = (response: Response) =>
	response.headers
		.getSetCookie()
		.map((c) => c.split(';')[0])
		.join('; ');
const userOf = async (cookie: string) =>
	(await auth.api.getSession({ headers: new Headers({ cookie }) }))?.user.id;

test('daftar, masuk, lalu keluar', async () => {
	const created = await post('/sign-up/email', account);
	assert.equal(created.status, 200);
	assert.match(created.headers.getSetCookie()[0], /__Secure-.*HttpOnly.*SameSite=Lax/i);

	const signedIn = await post('/sign-in/email', account);
	const cookie = cookieOf(signedIn);
	const [user] = await db.select().from(s.users);
	assert.equal(await userOf(cookie), user.id);
	assert.equal(await userOf(cookie.replace(/=.{5}/, '=xxxxx')), undefined);

	await post('/sign-out', {}, '10.0.0.1', cookie);
	assert.equal(await userOf(cookie), undefined);
});

test('kata sandi disimpan sebagai hash, email dobel ditolak', async () => {
	const [row] = await db.select().from(s.authAccounts);
	assert.ok(row.password && !row.password.includes(account.password));
	const again = await post('/sign-up/email', { ...account, name: 'Lain' });
	assert.equal(again.status, 422);
	assert.match((await again.json()).code, /^USER_ALREADY_EXISTS/);
	assert.equal(await db.$count(s.users), 1);
});

test('kata sandi salah dan email tak dikenal dijawab sama, lalu dibatasi per alamat', async () => {
	const wrong = { ...account, password: 'salah-sekali' };
	const a = await post('/sign-in/email', wrong, '10.0.0.2');
	const b = await post('/sign-in/email', { ...wrong, email: 'x@example.com' }, '10.0.0.2');
	assert.deepEqual([a.status, await a.text()], [b.status, await b.text()]);
	assert.equal(a.status, 401);
	const statuses = [];
	for (let i = 0; i < 9; i++) statuses.push((await post('/sign-in/email', wrong, '10.0.0.2')).status);
	assert.deepEqual(statuses, [...Array(8).fill(401), 429]);
	assert.equal((await post('/sign-in/email', account, '10.0.0.3')).status, 200);
});

test('klub pertama: pembuatnya jadi pengurus, menekan dua kali tidak dobel', async () => {
	const [user] = await db.select().from(s.users).where(eq(s.users.email, account.email));
	const club = { name: 'Klub Ani', sportType: 'voli', city: 'Solo', address: null, description: null };
	await Promise.all([createFirstClub(db, user.id, club), createFirstClub(db, user.id, club)]);
	assert.equal(await db.$count(s.clubs), 1);
	assert.equal((await findAdminClub(db, user.id))?.name, 'Klub Ani');
});
