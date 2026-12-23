import assert from 'node:assert/strict';
import { globSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { before, test } from 'node:test';
import { pathToFileURL } from 'node:url';
import { eq } from 'drizzle-orm';
import { todayInJakarta } from '../format.ts';
import { openLocalDatabase } from './db/local.ts';
import * as s from './db/schema.ts';

// Modul $app hanya ada di dalam Vite, jadi diganti supaya load dan action asli bisa dipanggil dari Node.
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
const today = todayInJakarta();

type Handler = (event: object) => Promise<Record<string, unknown>>;
const root = 'src/routes/(app)';
const pages = await Promise.all(
	globSync('src/routes/[(]app[)]/**/+{page,layout}.server.ts').map(async (file) => {
		const module = await import(pathToFileURL(file).href);
		return {
			name: file.replaceAll('\\', '/').slice(root.length),
			load: module.load as Handler,
			actions: Object.values((module.actions ?? {}) as Record<string, Handler>)
		};
	})
);
const page = (name: string) => {
	const found = pages.find((p) => p.name === name);
	assert.ok(found, name);
	return found;
};

const event = (
	userId: string | null,
	{ id = 'merah-sesi', search = '', form = {} as Record<string, string> } = {}
) => ({
	locals: { userId },
	params: { id },
	url: new URL(`http://localhost/${search}`),
	request: new Request('http://localhost/', { method: 'POST', body: new URLSearchParams(form) })
});

before(async () => {
	for (const club of ['merah', 'biru']) {
		const key = (name: string) => `${club}-${name}`;
		await db.insert(s.clubs).values({ id: club, name: club, sportType: 'futsal', city: 'X' });
		await db.insert(s.users).values([
			{ id: key('admin'), name: 'A', email: `${club}@example.com` },
			{ id: key('pelatih'), name: 'P', email: `pelatih-${club}@example.com` }
		]);
		await db.insert(s.clubMembers).values([
			{ clubId: club, userId: key('admin'), role: 'admin' },
			{ clubId: club, userId: key('pelatih'), role: 'coach' }
		]);
		await db.insert(s.coaches).values({ id: key('coach'), clubId: club, name: key('coach') });
		await db.insert(s.teams).values({ id: key('tim'), clubId: club, name: key('tim') });
		await db.insert(s.athletes).values({
			id: key('anak'),
			clubId: club,
			teamId: key('tim'),
			fullName: key('anak'),
			birthDate: '2015-01-01',
			gender: 'L',
			joinedAt: today
		});
		await db.insert(s.trainingSessions).values({
			id: key('sesi'),
			clubId: club,
			teamId: key('tim'),
			title: key('sesi'),
			date: today,
			startTime: '07:00',
			endTime: '08:00'
		});
	}
});

test('semua halaman pengurus ditemukan', () => assert.ok(pages.length >= 8, String(pages.length)));

for (const { name, load, actions } of pages) {
	test(`${name}: menolak tamu dan pelatih`, async () => {
		for (const handler of [load, ...actions]) {
			await assert.rejects(async () => handler(event(null)), { status: 401 });
			await assert.rejects(async () => handler(event('merah-pelatih')), { status: 403 });
		}
	});
}

test('jadwal: hanya sesi dan kelompok klub sendiri, saringan klub lain diabaikan', async () => {
	const { load } = page('/jadwal/+page.server.ts');
	const data = await load(event('merah-admin', { search: '?kelompok=biru-tim' }));
	const text = JSON.stringify([data.teams, await data.sessions]);
	assert.match(text, /merah-sesi/);
	assert.doesNotMatch(text, /biru/);
	assert.equal((data.query as { teamId: unknown }).teamId, null);
});

test('buat jadwal: pilihan dan isian hanya dari klub sendiri', async () => {
	const { load, actions } = page('/jadwal/buat/+page.server.ts');
	const options = JSON.stringify(await load(event('merah-admin', { search: '?kelompok=biru-tim' })));
	assert.match(options, /merah-tim.*merah-coach/);
	assert.doesNotMatch(options, /biru/);

	const form = {
		teamId: 'biru-tim',
		coachId: 'biru-coach',
		title: 'X',
		date: today,
		startTime: '09:00',
		endTime: '10:00'
	};
	const result = (await actions[0](event('merah-admin', { form }))) as {
		status: number;
		data: { errors: object };
	};
	assert.equal(result.status, 400);
	assert.deepEqual(Object.keys(result.data.errors), ['teamId', 'coachId']);
	assert.equal(await db.$count(s.trainingSessions), 2);
});

test('absensi: sesi klub lain tidak bisa dibuka maupun diisi', async () => {
	const { load, actions } = page('/jadwal/[id]/absensi/+page.server.ts');
	const foreign = { id: 'biru-sesi', form: { 'status-biru-anak': 'alpa' } };
	await assert.rejects(load(event('merah-admin', foreign)), { status: 404 });
	await assert.rejects(actions[0](event('merah-admin', foreign)), { status: 404 });

	// Id anak klub lain yang diselipkan ke sesi sendiri diabaikan.
	const form = { 'status-merah-anak': 'hadir', 'status-biru-anak': 'alpa' };
	await actions[0](event('merah-admin', { form }));
	const rows = await db.select({ id: s.attendances.athleteId }).from(s.attendances);
	assert.deepEqual(rows, [{ id: 'merah-anak' }]);
	assert.equal(
		await db.$count(s.attendances, eq(s.attendances.sessionId, 'biru-sesi')),
		0
	);
});

test('pelatih: hanya sesi yang dipimpin atau kelompok binaannya', async () => {
	const load = async (name: string) =>
		(await import(pathToFileURL(`src/routes/(pelatih)/${name}+page.server.ts`).href)) as {
			load: Handler;
			actions: Record<string, Handler>;
		};
	const list = await load('latihan/');
	const sheet = await load('latihan/[id]/absensi/');
	const save = sheet.actions.default;
	const reports = await load('latihan/rapor/');
	const report = await load('latihan/rapor/[id]/');
	const saveReport = report.actions.default;
	const history = await load('latihan/rapor/[id]/riwayat/');
	const loads = [list, sheet, reports, report, history].map((p) => p.load);
	for (const handler of [...loads, save, saveReport]) {
		await assert.rejects(async () => handler(event(null)), { status: 401 });
		await assert.rejects(async () => handler(event('merah-pelatih')), { status: 403 });
		await assert.rejects(async () => handler(event('merah-admin')), { status: 403 });
	}

	const coachId = 'merah-coach';
	await db.update(s.coaches).set({ userId: 'merah-pelatih' }).where(eq(s.coaches.id, coachId));
	const session = { clubId: 'merah', date: today, startTime: '09:00', endTime: '10:00' };
	await db.insert(s.teams).values({ id: 'merah-lain', clubId: 'merah', name: 'lain' });
	await db.insert(s.trainingSessions).values([
		{ ...session, id: 'dipimpin', teamId: 'merah-lain', title: 'X', coachId },
		{ ...session, id: 'bukan-saya', teamId: 'merah-lain', title: 'X' }
	]);
	const seen = async () =>
		((await list.load(event('merah-pelatih'))).todaySessions as { id: string }[]).map((x) => x.id);
	assert.deepEqual(await seen(), ['dipimpin']);
	await db.update(s.teams).set({ coachId }).where(eq(s.teams.id, 'merah-tim'));
	assert.deepEqual(await seen(), ['merah-sesi', 'dipimpin']);

	const other = { clubId: 'merah', birthDate: '2015-01-01', gender: 'L' as const, joinedAt: today };
	const outsider = { ...other, id: 'anak-lain', teamId: 'merah-lain', fullName: 'anak-lain' };
	await db.insert(s.athletes).values(outsider);
	const overview = await reports.load(event('merah-pelatih', { search: '?kelompok=merah-lain' }));
	assert.deepEqual((overview.teams as { id: string }[]).map((t) => t.id), ['merah-tim']);
	assert.deepEqual(((await overview.rows) as { name: string }[]).map((r) => r.name), ['merah-anak']);

	for (const id of ['anak-lain', 'biru-anak']) {
		await assert.rejects(report.load(event('merah-pelatih', { id })), { status: 404 });
		await assert.rejects(saveReport(event('merah-pelatih', { id })), { status: 404 });
		await assert.rejects(history.load(event('merah-pelatih', { id })), { status: 404 });
	}
	assert.ok(await history.load(event('merah-pelatih', { id: 'merah-anak' })));
	const partial = await saveReport(
		event('merah-pelatih', { id: 'merah-anak', form: { 'skor-teknik': '4' } })
	);
	assert.equal(partial.status, 400);

	for (const id of ['bukan-saya', 'biru-sesi']) {
		await assert.rejects(sheet.load(event('merah-pelatih', { id })), { status: 404 });
		await assert.rejects(save(event('merah-pelatih', { id })), { status: 404 });
	}
	const form = { 'status-merah-anak': 'sakit' };
	await save(event('merah-pelatih', { form }));
	const [row] = await db.select().from(s.attendances);
	assert.deepEqual([row.status, row.recordedBy], ['sakit', 'merah-pelatih']);

	// Halaman pengurus mengarahkan pelatih ke halamannya sendiri, tanpa menjalankan aksinya.
	for (const { load, actions } of pages) {
		for (const handler of [load, ...actions]) {
			await assert.rejects(async () => handler(event('merah-pelatih')), {
				status: 303,
				location: '/latihan'
			});
		}
	}
});

test('orang tua: hanya anak yang tertaut ke akunnya, hanya baca', async () => {
	const load = async (name: string) =>
		(await import(pathToFileURL(`src/routes/(ortu)/ortu/${name}+page.server.ts`).href)) as {
			load: Handler;
			actions?: object;
		};
	const home = await load('');
	const report = await load('[id]/rapor/');
	const schedule = await load('[id]/jadwal/');
	const bills = await load('[id]/tagihan/');
	const root = await load('[id]/');
	const childPages = [report, schedule, bills, root];
	for (const page of childPages) assert.equal(page.actions, undefined);
	const parent = 'merah-ortu';
	const own = event(parent, { id: 'merah-anak' });
	await db.insert(s.users).values({ id: parent, name: 'O', email: 'ortu@example.com' });
	for (const handler of [home, ...childPages].map((p) => p.load)) {
		await assert.rejects(async () => handler(event(null)), { status: 401 });
		await assert.rejects(async () => handler(event('merah-admin')), { status: 403 });
		await assert.rejects(async () => handler(own), { status: 403 });
	}

	const guardian = { userId: parent, name: 'O', relation: 'ibu' as const };
	await db.insert(s.athleteGuardians).values([
		{ ...guardian, athleteId: 'merah-anak' },
		{ ...guardian, athleteId: 'merah-anak' },
		// Tertaut di klub yang tidak pernah memberi akses, jadi tidak boleh terlihat.
		{ ...guardian, athleteId: 'biru-anak' }
	]);
	await db.insert(s.clubMembers).values({ clubId: 'merah', userId: parent, role: 'parent' });
	const { children } = await home.load(own);
	assert.deepEqual((children as { id: string }[]).map((c) => c.id), ['merah-anak']);
	assert.equal(((await report.load(own)).athlete as { id: string }).id, 'merah-anak');
	for (const id of ['anak-lain', 'biru-anak']) {
		for (const page of childPages) {
			await assert.rejects(page.load(event(parent, { id })), { status: 404 });
		}
	}
	assert.ok(await schedule.load(own));
	assert.ok(await bills.load(own));
	await assert.rejects(root.load(own), { status: 303, location: '/ortu/merah-anak/jadwal' });
	for (const { load, actions } of pages) {
		for (const handler of [load, ...actions]) {
			await assert.rejects(async () => handler(own), { status: 303, location: '/ortu' });
		}
	}

	await db.update(s.clubMembers).set({ status: 'nonaktif' }).where(eq(s.clubMembers.userId, parent));
	for (const page of childPages) await assert.rejects(page.load(own), { status: 403 });
});
