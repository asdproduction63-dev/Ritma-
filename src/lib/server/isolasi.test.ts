import assert from 'node:assert/strict';
import { globSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { before, test } from 'node:test';
import { pathToFileURL } from 'node:url';
import { eq } from 'drizzle-orm';
import { todayInJakarta } from '../format.ts';
import { openLocalDatabase } from './db/local.ts';
import * as s from './db/schema.ts';

// Modul $app hanya ada di dalam Vite, jadi diganti supaya handler asli bisa dipanggil dari Node.
const stubs: Record<string, string> = {
	'$app/env': 'export const dev = false;',
	'$app/env/private': 'export const DATABASE_URL = undefined;'
};
registerHooks({
	resolve: (specifier, context, next) =>
		specifier in stubs
			? { url: `data:text/javascript,${encodeURIComponent(stubs[specifier])}`, shortCircuit: true }
			: next(specifier, context)
});

const db = await openLocalDatabase();
(globalThis as { ritmaDb?: unknown }).ritmaDb = Promise.resolve(db);

const root = 'src/routes/api/klub/[[]clubId[]]';
const routes = globSync(`${root}/**/+server.ts`);
type Handler = (event: object) => Promise<Response>;
const handlers = await Promise.all(
	routes.map(async (file) => ({
		file,
		...((await import(pathToFileURL(file).href)) as { GET?: Handler; POST?: Handler; PUT?: Handler; PATCH?: Handler; DELETE?: Handler })
	}))
);
const call = (
	GET: Handler,
	userId: string | null,
	clubId: string,
	{ sessionId = `${clubId}-sesi`, invoiceId = `${clubId}-tagihan`, athleteId = `${clubId}-anak`, coachId = `${clubId}-coach`, teamId = `${clubId}-tim`, invitationId = `${clubId}-undangan`, guardianId = `${clubId}-wali`, target = `${clubId}-admin`, search = '', body = '{}' } = {}
) =>
	GET({
		locals: { userId },
		params: { clubId, sessionId, invoiceId, athleteId, coachId, teamId, invitationId, guardianId, userId: target },
		url: new URL(`http://localhost/${search}`),
		request: new Request('http://localhost/', { method: 'POST', body })
	});
const handlerFor = (path: string) => {
	const found = handlers.find(({ file }) => file.replaceAll('\\', '/').endsWith(path));
	assert.ok(found, path);
	return found;
};
const getterFor = (path: string) => {
	const { GET } = handlerFor(path);
	assert.ok(GET, path);
	return GET;
};

before(async () => {
	const date = todayInJakarta();
	for (const club of ['merah', 'biru']) {
		const key = (name: string) => `${club}-${name}`;
		await db.insert(s.clubs).values({ id: club, name: key('klub'), sportType: 'futsal', city: 'X' });
		await db
			.insert(s.users)
			.values({ id: key('admin'), name: 'A', email: `${club}@example.com` });
		await db.insert(s.clubMembers).values({ clubId: club, userId: key('admin'), role: 'admin' });
		await db.insert(s.adminInvitations).values({
			id: key('undangan'),
			clubId: club,
			name: key('undangan'),
			tokenHash: club,
			expiresAt: new Date(Date.now() + 86_400_000)
		});
		await db.insert(s.coaches).values({ id: key('coach'), clubId: club, name: key('coach') });
		await db.insert(s.teams).values({ id: key('tim'), clubId: club, name: key('tim') });
		await db.insert(s.athletes).values({
			id: key('anak'),
			clubId: club,
			teamId: key('tim'),
			fullName: key('anak'),
			birthDate: '2015-01-01',
			gender: 'L',
			joinedAt: date
		});
		await db.insert(s.trainingSessions).values({
			id: key('sesi'),
			clubId: club,
			teamId: key('tim'),
			title: key('sesi'),
			date,
			startTime: '07:00',
			endTime: '08:00'
		});
		await db
			.insert(s.attendances)
			.values({ sessionId: key('sesi'), athleteId: key('anak'), status: 'hadir' });
		await db.insert(s.invoices).values({
			id: key('tagihan'),
			clubId: club,
			athleteId: key('anak'),
			periodMonth: 1,
			periodYear: 2026,
			amount: 1000,
			dueDate: date
		});
	}
	await db.insert(s.clubMembers).values([
		{ clubId: 'biru', userId: 'merah-admin', role: 'coach' },
		{ clubId: 'biru', userId: 'merah-admin', role: 'parent' }
	]);
});

test('semua endpoint klub ikut diuji', () => assert.equal(routes.length, 27));

for (const { file, GET, POST, PUT, PATCH, DELETE } of handlers) {
	const name = file.replaceAll('\\', '/').split('[clubId]/')[1];

	if (GET) test(`${name}: pengurus hanya menerima data klubnya`, async () => {
		for (const [club, other] of [['merah', 'biru'], ['biru', 'merah']]) {
			const body = await (await call(GET, `${club}-admin`, club)).text();
			assert.match(body, new RegExp(`${club}-`));
			assert.doesNotMatch(body, new RegExp(other));
		}
	});

	for (const [method, handler] of Object.entries({ GET, POST, PUT, PATCH, DELETE })) {
		if (!handler) continue;
		test(`${method} ${name}: menolak tamu, orang luar, serta pelatih dan orang tua`, async () => {
			await assert.rejects(call(handler, null, 'merah'), { status: 401 });
			await assert.rejects(call(handler, 'biru-admin', 'merah'), { status: 404 });
			await assert.rejects(call(handler, 'merah-admin', 'biru'), { status: 404 });
			await assert.rejects(call(handler, 'merah-admin', 'tidak-ada'), { status: 404 });
			await assert.rejects(call(handler, 'merah-admin', "merah' or '1'='1"), { status: 404 });
		});
	}
}

for (const path of ['', 'absensi/', 'ringkasan/']) {
	test(`detail jadwal ${path}: sesi klub lain tidak ditemukan`, async () => {
		const GET = getterFor(`jadwal/[sessionId]/${path}+server.ts`);
		await assert.rejects(call(GET, 'merah-admin', 'merah', { sessionId: 'biru-sesi' }), {
			status: 404
		});
	});
}

test('mengubah profil klub lewat API', async () => {
	const { PUT, GET } = handlerFor('klub/[clubId]/+server.ts');
	assert.ok(PUT && GET);
	const put = (body: unknown) => call(PUT, 'merah-admin', 'merah', { body: JSON.stringify(body) });
	const wrong = await put({ name: 'X', sportType: 5, city: ' ' });
	assert.equal(wrong.status, 400);
	assert.deepEqual(Object.keys((await wrong.json()).errors), ['sportType', 'city']);
	for (const body of [null, [], 'x']) await assert.rejects(put(body), { status: 400 });
	await assert.rejects(call(PUT, 'merah-admin', 'merah', { body: '{' }), { status: 400 });

	const profile = { name: 'merah-baru', sportType: 'voli', city: 'Y', address: null, description: 'D' };
	const saved = await put({ ...profile, id: 'biru', logoUrl: 'x' });
	assert.deepEqual([saved.status, await saved.json()], [200, profile]);
	const other = await (await call(GET, 'biru-admin', 'biru')).json();
	assert.equal(other.name, 'biru-klub');
});

test('menambah dan mengubah pelatih lewat API', async () => {
	const { POST } = handlerFor('pelatih/+server.ts');
	const { PUT } = handlerFor('pelatih/[coachId]/+server.ts');
	assert.ok(POST && PUT);
	const send = (handler: Handler, body: object, coachId?: string) =>
		call(handler, 'merah-admin', 'merah', { coachId, body: JSON.stringify(body) });
	const wrong = await send(POST, { name: '', phone: 'abc', email: 'x' });
	assert.equal(wrong.status, 400);
	assert.deepEqual(Object.keys((await wrong.json()).errors), ['name', 'phone', 'email']);

	const created = await send(POST, { name: 'Baru', userId: 'biru-admin', clubId: 'biru' });
	const coach = await created.json();
	assert.equal(created.status, 201);
	assert.deepEqual([coach.isActive, coach.hasAccount, 'userId' in coach], [true, false, false]);
	for (const status of [undefined, '', 1, 'x']) {
		const refused = await send(PUT, { name: 'Baru', status }, coach.id);
		assert.deepEqual(Object.keys((await refused.json()).errors), ['status']);
	}
	const updated = await send(PUT, { name: 'Ganti', status: 'nonaktif' }, coach.id);
	assert.deepEqual(await updated.json(), { ...coach, name: 'Ganti', isActive: false });
	const foreign = send(PUT, { name: 'X', status: 'aktif' }, 'biru-coach');
	await assert.rejects(foreign, { status: 404 });
});

test('menambah dan mengubah anak beserta wali lewat API', async () => {
	const { POST } = handlerFor('klub/[clubId]/anak/+server.ts');
	const { PUT } = handlerFor('klub/[clubId]/anak/[athleteId]/+server.ts');
	assert.ok(POST && PUT);
	const send = (handler: Handler, body: object, athleteId?: string) =>
		call(handler, 'merah-admin', 'merah', { athleteId, body: JSON.stringify(body) });
	const child = {
		fullName: 'Anak API',
		birthDate: '2015-02-03',
		gender: 'P',
		joinedAt: '2026-01-01',
		teamId: 'merah-tim'
	};
	const errors = async (body: object) => {
		const response = await send(POST, { ...child, ...body });
		assert.equal(response.status, 400);
		return (await response.json()).errors;
	};
	assert.deepEqual(Object.keys(await errors({ gender: 'x' })), ['gender']);
	assert.deepEqual(Object.keys(await errors({ teamId: 'biru-tim' })), ['teamId']);
	const badGuardian = await errors({ guardians: [{ name: 'Ibu', relation: 'x' }] });
	assert.deepEqual(Object.keys(badGuardian.guardians[0]), ['relation']);
	await assert.rejects(send(POST, { ...child, guardians: 'x' }), { status: 400 });

	const guardians = [
		{ name: 'Ibu', relation: 'ibu', phone: '081234567890' },
		{ name: 'Ayah', relation: 'ayah' }
	];
	const created = await send(POST, { ...child, guardians });
	assert.equal(created.status, 201);
	const athlete = await created.json();
	assert.deepEqual(athlete.guardians.map((g: { name: string }) => g.name), ['Ibu', 'Ayah']);
	assert.deepEqual(Object.keys(await errors({})), ['fullName']);

	const update = { ...child, status: 'nonaktif' };
	const kept = await (await send(PUT, update, athlete.id)).json();
	assert.deepEqual([kept.status, kept.guardians], ['nonaktif', athlete.guardians]);
	const [mother] = athlete.guardians;
	const changed = await send(PUT, { ...update, guardians: [{ ...mother, name: 'Bunda' }] }, athlete.id);
	assert.deepEqual((await changed.json()).guardians, [{ ...mother, name: 'Bunda' }]);
	const unknown = send(PUT, { ...update, guardians: [{ ...mother, id: 'asing' }] }, athlete.id);
	await assert.rejects(unknown, { status: 400 });
	await assert.rejects(send(PUT, update, 'biru-anak'), { status: 404 });
});

test('menambah dan mengubah kelompok lewat API', async () => {
	const { POST } = handlerFor('kelompok/+server.ts');
	const { PUT, GET } = handlerFor('kelompok/[teamId]/+server.ts');
	assert.ok(POST && PUT && GET);
	const send = (handler: Handler, body: object, teamId?: string) =>
		call(handler, 'merah-admin', 'merah', { teamId, body: JSON.stringify(body) });
	const refused = async (body: object) => {
		const response = await send(POST, body);
		assert.equal(response.status, 400);
		return Object.keys((await response.json()).errors);
	};
	assert.deepEqual(await refused({ name: 'Baru', coachId: 'biru-coach' }), ['coachId']);
	assert.deepEqual(await refused({ name: 'MERAH-TIM' }), ['name']);
	for (const memberIds of [['biru-anak'], 'x', [1], null]) {
		assert.deepEqual(await refused({ name: 'Baru', memberIds }), ['memberIds']);
	}

	const body = { name: 'Baru', coachId: 'merah-coach' };
	const created = await send(POST, { ...body, memberIds: ['merah-anak', 'merah-anak'] });
	const team = await created.json();
	assert.equal(created.status, 201);
	assert.deepEqual(team.members, [{ id: 'merah-anak', name: 'merah-anak' }]);
	const old = await (await call(GET, 'merah-admin', 'merah')).json();
	assert.deepEqual(old.members, []);

	const update = { ...body, name: 'Ganti', status: 'aktif' };
	assert.deepEqual((await (await send(PUT, update, team.id)).json()).members, team.members);
	const emptied = await send(PUT, { ...update, memberIds: [] }, team.id);
	assert.deepEqual(await emptied.json(), { ...team, name: 'Ganti', members: [] });
	await assert.rejects(send(PUT, update, 'biru-tim'), { status: 404 });
	await send(PUT, { name: 'merah-tim', status: 'aktif', memberIds: ['merah-anak'] }, 'merah-tim');
});

test('membuat dan melihat daftar klub sendiri lewat API', async () => {
	const file = 'src/routes/api/klub/+server.ts';
	const { GET, POST } = (await import(pathToFileURL(file).href)) as Record<string, Handler>;
	const list = async (userId: string) => (await call(GET, userId, '')).json();
	const create = (userId: string | null, body: object) =>
		call(POST, userId, '', { body: JSON.stringify(body) });
	await assert.rejects(call(GET, null, ''), { status: 401 });
	await assert.rejects(create(null, {}), { status: 401 });

	await db.insert(s.users).values({ id: 'baru', name: 'B', email: 'baru@example.com' });
	assert.deepEqual(await list('baru'), []);
	const club = { name: 'Klub Baru', sportType: 'voli', city: 'X' };
	assert.equal((await create('baru', { ...club, city: '' })).status, 400);
	const created = await create('baru', club);
	const { id } = await created.json();
	assert.equal(created.status, 201);
	assert.deepEqual(await list('baru'), [{ id, name: 'Klub Baru', roles: ['admin'] }]);
	await assert.rejects(create('baru', club), { status: 409 });

	const both = await list('merah-admin');
	assert.deepEqual(
		both.map((c: { id: string; roles: string[] }) => [c.id, c.roles.toSorted()]),
		[
			['merah', ['admin']],
			['biru', ['coach', 'parent']]
		]
	);
});

test('mengundang dan membatalkan lewat API', async () => {
	const { GET, POST } = handlerFor('undangan/+server.ts');
	const { DELETE } = handlerFor('undangan/[invitationId]/+server.ts');
	assert.ok(GET && POST && DELETE);
	const invite = (body: object) =>
		call(POST, 'merah-admin', 'merah', { body: JSON.stringify(body) });
	const pending = async () =>
		(await (await call(GET, 'merah-admin', 'merah')).json()) as Record<string, string>[];
	for (const [body, field] of [[{ role: 'x' }, 'role'], [{ role: 'admin' }, 'name']] as const) {
		const response = await invite(body);
		assert.equal(response.status, 400);
		assert.deepEqual(Object.keys((await response.json()).errors), [field]);
	}
	const guardian = { name: 'W', relation: 'ibu' as const };
	await db.insert(s.athleteGuardians).values([
		{ ...guardian, id: 'merah-wali', athleteId: 'merah-anak' },
		{ ...guardian, id: 'biru-wali', athleteId: 'biru-anak' }
	]);
	for (const body of [
		{ role: 'coach', coachId: 'biru-coach' },
		{ role: 'coach' },
		{ role: 'parent', athleteId: 'biru-anak', guardianId: 'biru-wali' },
		{ role: 'parent', athleteId: 'merah-anak', guardianId: 'biru-wali' }
	]) {
		await assert.rejects(invite(body), { status: 404 });
	}
	for (const body of [
		{ role: 'admin', name: 'P' },
		{ role: 'coach', coachId: 'merah-coach' },
		{ role: 'parent', athleteId: 'merah-anak', guardianId: 'merah-wali' }
	]) {
		const response = await invite(body);
		assert.equal(response.status, 201);
		assert.match((await response.json()).link, /^http:\/\/localhost\/undangan\/.{40,}$/);
	}
	const list = await pending();
	assert.deepEqual(list.map((i) => i.role), ['admin', 'admin', 'coach', 'parent']);
	assert.doesNotMatch(JSON.stringify(list), /token/i);

	const cancel = (invitationId: string) => call(DELETE, 'merah-admin', 'merah', { invitationId });
	await assert.rejects(cancel('biru-undangan'), { status: 404 });
	assert.equal((await cancel('merah-undangan')).status, 204);
	assert.equal((await pending()).length, 3);
});

test('menerima undangan lewat API', async () => {
	const file = 'src/routes/api/undangan/[token]/+server.ts';
	const { GET, POST } = (await import(pathToFileURL(file).href)) as Record<string, Handler>;
	const { POST: invite } = handlerFor('undangan/+server.ts');
	assert.ok(invite);
	const body = JSON.stringify({ role: 'admin', name: 'Tamu' });
	const { link } = await (await call(invite, 'merah-admin', 'merah', { body })).json();
	const event = (userId: string | null, token = link.split('/').at(-1)) => ({
		locals: { userId },
		params: { token },
		setHeaders: () => {}
	});
	const info = await (await GET(event(null))).json();
	assert.deepEqual([info.role, info.name, info.childName], ['admin', 'Tamu', null]);
	await assert.rejects(GET(event(null, 'ngawur')), { status: 404 });
	await assert.rejects(POST(event(null)), { status: 401 });
	await assert.rejects(POST(event('biru-admin')), { status: 409 });

	await db.insert(s.users).values({ id: 'tamu', name: 'T', email: 'tamu@example.com' });
	const joined = await (await POST(event('tamu'))).json();
	assert.deepEqual([joined.role, joined.clubId], ['admin', 'merah']);
	await assert.rejects(POST(event('tamu')), { status: 404 });
});

test('mengubah peran dan mencabut akses lewat API', async () => {
	const { GET, POST } = handlerFor('pengurus/+server.ts');
	const { DELETE: demote } = handlerFor('pengurus/[userId]/+server.ts');
	const { DELETE: coachOff } = handlerFor('pelatih/[coachId]/akun/+server.ts');
	const { DELETE: guardianOff } = handlerFor('wali/[guardianId]/akun/+server.ts');
	assert.ok(GET && POST && demote && coachOff && guardianOff);
	const as = (handler: Handler, options = {}) => call(handler, 'merah-admin', 'merah', options);
	const promote = (coachId: unknown) => as(POST, { body: JSON.stringify({ coachId }) });
	for (const id of ['merah-coach', 'biru-coach', 5]) {
		await assert.rejects(promote(id), { status: 409 });
	}
	await assert.rejects(as(coachOff), { status: 404 });

	await db.insert(s.users).values({ id: 'dwi', name: 'D', email: 'dwi@example.com' });
	await db.update(s.coaches).set({ userId: 'dwi' }).where(eq(s.coaches.id, 'merah-coach'));
	await db
		.update(s.athleteGuardians)
		.set({ userId: 'dwi' })
		.where(eq(s.athleteGuardians.id, 'merah-wali'));
	await db.insert(s.clubMembers).values([
		{ clubId: 'merah', userId: 'dwi', role: 'coach' },
		{ clubId: 'merah', userId: 'dwi', role: 'parent' }
	]);
	const roles = async () =>
		(
			await db
				.select({ role: s.clubMembers.role, status: s.clubMembers.status })
				.from(s.clubMembers)
				.where(eq(s.clubMembers.userId, 'dwi'))
		)
			.filter((m) => m.status === 'aktif')
			.map((m) => m.role)
			.sort();
	assert.equal((await promote('merah-coach')).status, 201);
	assert.deepEqual(await roles(), ['admin', 'coach', 'parent']);
	await assert.rejects(as(demote), { status: 409 });
	await assert.rejects(as(demote, { target: 'biru-admin' }), { status: 404 });
	assert.equal((await as(demote, { target: 'dwi' })).status, 204);
	assert.deepEqual(await roles(), ['coach', 'parent']);
	assert.equal((await as(coachOff)).status, 204);
	assert.deepEqual(await roles(), ['parent']);
	await assert.rejects(as(guardianOff, { athleteId: 'biru-anak' }), { status: 404 });
	assert.equal((await as(guardianOff)).status, 204);
	assert.deepEqual(await roles(), []);
	await assert.rejects(as(guardianOff), { status: 404 });
});

test('daftar jadwal: tanggal yang salah ditolak', async () => {
	const GET = getterFor('jadwal/+server.ts');
	for (const search of [
		'?dari=besok',
		'?dari=2026-02-30',
		'?dari=2026-12-02&sampai=2026-12-01',
		'?dari=2026-01-01&sampai=2026-12-31'
	]) {
		await assert.rejects(call(GET, 'merah-admin', 'merah', { search }), { status: 400 }, search);
	}
	const other = await call(GET, 'merah-admin', 'merah', { search: '?kelompok=biru-tim' });
	assert.deepEqual(await other.json(), []);
});

test('membuat jadwal lewat API', async () => {
	const { POST } = handlerFor('jadwal/+server.ts');
	assert.ok(POST);
	const send = (body: string) => call(POST, 'merah-admin', 'merah', { body });
	const input = {
		teamId: 'merah-tim',
		title: 'Baru',
		date: '2030-01-01',
		startTime: '07:00',
		endTime: '08:00'
	};
	const created = await send(JSON.stringify(input));
	assert.equal(created.status, 201);
	assert.equal((await created.json()).title, 'Baru');
	const foreign = await send(JSON.stringify({ ...input, teamId: 'biru-tim' }));
	assert.equal(foreign.status, 400);
	assert.ok((await foreign.json()).errors.teamId);
	assert.equal((await send('null')).status, 400);
	await assert.rejects(send('bukan json'), { status: 400 });
});

test('menyimpan absensi lewat API', async () => {
	const { PUT } = handlerFor('absensi/+server.ts');
	assert.ok(PUT);
	const send = (records: unknown, sessionId = 'merah-sesi') =>
		call(PUT, 'merah-admin', 'merah', { sessionId, body: JSON.stringify({ records }) });
	const saved = await send({ 'merah-anak': 'izin', 'biru-anak': 'hadir' });
	assert.deepEqual((await saved.json()).records, { 'merah-anak': 'izin' });
	for (const bad of [{}, null, 'x', { 'merah-anak': 'bolos' }]) {
		const response = await send(bad);
		assert.equal(response.status, 400);
		assert.deepEqual((await response.json()).missing, ['merah-anak']);
	}
	await assert.rejects(send({ 'biru-anak': 'alpa' }, 'biru-sesi'), { status: 404 });
});

test('membuat tagihan lewat API: semua anak klub sendiri, anak klub lain ditolak', async () => {
	const { POST } = handlerFor('tagihan/+server.ts');
	assert.ok(POST);
	const send = (body: object) =>
		call(POST, 'merah-admin', 'merah', { body: JSON.stringify(body) });
	const period = todayInJakarta().slice(0, 7);
	const input = { period, defaultAmount: 150000, dueDate: `${period}-10` };
	assert.equal((await send({ ...input, selected: ['biru-anak'] })).status, 400);
	assert.equal((await send({})).status, 400);
	const created = await send(input);
	assert.deepEqual([created.status, await created.json()], [201, { created: 1 }]);
});

test('mengubah nominal lewat API: tagihan klub lain tidak ditemukan', async () => {
	const { PATCH } = handlerFor('tagihan/[invoiceId]/+server.ts');
	assert.ok(PATCH);
	const send = (amount: unknown, invoiceId = 'merah-tagihan') =>
		call(PATCH, 'merah-admin', 'merah', { invoiceId, body: JSON.stringify({ amount }) });
	assert.equal((await (await send(2500)).json()).amount, 2500);
	assert.equal((await send(null)).status, 400);
	await assert.rejects(send(1, 'biru-tagihan'), { status: 404 });
});

test('detail tagihan klub lain tidak ditemukan', async () => {
	const GET = getterFor('tagihan/[invoiceId]/+server.ts');
	await assert.rejects(call(GET, 'merah-admin', 'merah', { invoiceId: 'biru-tagihan' }), {
		status: 404
	});
});

test('mencatat pembayaran lewat API', async () => {
	const { POST } = handlerFor('pembayaran/+server.ts');
	assert.ok(POST);
	const body = JSON.stringify({ amount: 400, paidAt: todayInJakarta(), method: 'tunai' });
	const send = (invoiceId: string, text = body) =>
		call(POST, 'merah-admin', 'merah', { invoiceId, body: text });
	const saved = await send('merah-tagihan');
	assert.equal(saved.status, 201);
	const invoice = await saved.json();
	assert.deepEqual([invoice.paidAmount, invoice.status], [400, 'sebagian']);
	assert.equal((await send('merah-tagihan', '{}')).status, 400);
	await assert.rejects(send('biru-tagihan'), { status: 404 });
});

test('menyimpan rapor lewat API', async () => {
	const { PUT } = handlerFor('rapor/[athleteId]/+server.ts');
	assert.ok(PUT);
	const scores = { teknik: 4, kebugaran: 3, 'kerja-sama': 5, disiplin: 4 };
	const send = (body: unknown, options = {}) =>
		call(PUT, 'merah-admin', 'merah', { body: JSON.stringify(body), ...options });
	const saved = await (await send({ scores, level: 'Level 2', note: ' Bagus ' })).json();
	assert.deepEqual([saved.scores, saved.level, saved.note, saved.filled], [scores, 'Level 2', 'Bagus', true]);
	const refused = await send({ scores: { ...scores, teknik: 6 }, level: 'Level 9' });
	assert.equal(refused.status, 400);
	const { errors } = await refused.json();
	assert.deepEqual([errors.scores, Boolean(errors.level), errors.note], [['teknik'], true, null]);
	assert.equal((await send(null)).status, 400);
	await assert.rejects(send({}, { search: '?bulan=2999-01' }), { status: 400 });
	await assert.rejects(send({}, { athleteId: 'biru-anak' }), { status: 404 });
});

test('riwayat rapor lewat API: isi lengkap, terbaru dulu, anak klub lain tidak ditemukan', async () => {
	const { PUT } = handlerFor('rapor/[athleteId]/+server.ts');
	assert.ok(PUT);
	const [year, month] = todayInJakarta().split('-').map(Number);
	const thisMonth = todayInJakarta().slice(0, 7);
	const lastMonth = new Date(Date.UTC(year, month - 2, 1)).toISOString().slice(0, 7);
	await db.update(s.athletes).set({ joinedAt: '2020-01-01' }).where(eq(s.athletes.id, 'merah-anak'));
	const scores = { teknik: 1, kebugaran: 2, 'kerja-sama': 3, disiplin: 4 };
	const body = JSON.stringify({ scores, level: 'Level 1', note: 'Lama' });
	for (const bulan of [thisMonth, lastMonth]) {
		const saved = await call(PUT, 'merah-admin', 'merah', { body, search: `?bulan=${bulan}` });
		assert.equal(saved.status, 200);
	}
	const GET = getterFor('rapor/[athleteId]/riwayat/+server.ts');
	const { reports } = await (await call(GET, 'merah-admin', 'merah')).json();
	assert.deepEqual(reports.map((r: { period: string }) => r.period), [thisMonth, lastMonth]);
	assert.deepEqual(reports[1], {
		period: lastMonth,
		level: 'Level 1',
		scores,
		average: 2.5,
		note: 'Lama'
	});
	await assert.rejects(call(GET, 'merah-admin', 'merah', { athleteId: 'biru-anak' }), {
		status: 404
	});
});
