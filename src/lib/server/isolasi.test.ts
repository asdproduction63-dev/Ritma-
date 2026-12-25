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
		...((await import(pathToFileURL(file).href)) as { GET?: Handler; POST?: Handler; PUT?: Handler; PATCH?: Handler })
	}))
);
const call = (
	GET: Handler,
	userId: string | null,
	clubId: string,
	{ sessionId = `${clubId}-sesi`, invoiceId = `${clubId}-tagihan`, athleteId = `${clubId}-anak`, search = '', body = '{}' } = {}
) =>
	GET({
		locals: { userId },
		params: { clubId, sessionId, invoiceId, athleteId },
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
		await db.insert(s.clubs).values({ id: club, name: club, sportType: 'futsal', city: 'X' });
		await db
			.insert(s.users)
			.values({ id: key('admin'), name: 'A', email: `${club}@example.com` });
		await db.insert(s.clubMembers).values({ clubId: club, userId: key('admin'), role: 'admin' });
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

test('semua endpoint klub ikut diuji', () => assert.equal(routes.length, 14));

for (const { file, GET, POST, PUT, PATCH } of handlers) {
	const name = file.replaceAll('\\', '/').split('[clubId]/')[1];

	if (GET) test(`${name}: pengurus hanya menerima data klubnya`, async () => {
		for (const [club, other] of [['merah', 'biru'], ['biru', 'merah']]) {
			const body = await (await call(GET, `${club}-admin`, club)).text();
			assert.match(body, new RegExp(`${club}-`));
			assert.doesNotMatch(body, new RegExp(other));
		}
	});

	for (const [method, handler] of Object.entries({ GET, POST, PUT, PATCH })) {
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
