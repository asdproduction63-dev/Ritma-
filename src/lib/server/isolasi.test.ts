import assert from 'node:assert/strict';
import { globSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { before, test } from 'node:test';
import { pathToFileURL } from 'node:url';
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
		GET: (await import(pathToFileURL(file).href)).GET as Handler
	}))
);
const call = (GET: Handler, userId: string | null, clubId: string) =>
	GET({ locals: { userId }, params: { clubId } });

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

test('semua endpoint ringkasan ikut diuji', () => assert.equal(routes.length, 5));

for (const { file, GET } of handlers) {
	const name = file.replaceAll('\\', '/').split('[clubId]/')[1];

	test(`${name}: pengurus hanya menerima data klubnya`, async () => {
		for (const [club, other] of [['merah', 'biru'], ['biru', 'merah']]) {
			const body = await (await call(GET, `${club}-admin`, club)).text();
			assert.match(body, new RegExp(`${club}-`));
			assert.doesNotMatch(body, new RegExp(other));
		}
	});

	test(`${name}: menolak tamu, orang luar, serta pelatih dan orang tua`, async () => {
		await assert.rejects(call(GET, null, 'merah'), { status: 401 });
		await assert.rejects(call(GET, 'biru-admin', 'merah'), { status: 404 });
		await assert.rejects(call(GET, 'merah-admin', 'biru'), { status: 404 });
		await assert.rejects(call(GET, 'merah-admin', 'tidak-ada'), { status: 404 });
		await assert.rejects(call(GET, 'merah-admin', "merah' or '1'='1"), { status: 404 });
	});
}
