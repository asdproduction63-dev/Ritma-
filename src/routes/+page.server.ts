import { error } from '@sveltejs/kit';
import { dev } from '$app/env';
import type { DashboardSummary } from '#lib/dashboard.ts';
import { todayInJakarta } from '#lib/format.ts';
import { findAdminClub } from '#lib/server/access.ts';
import { getDb, usesLocalDatabase } from '#lib/server/db/index.ts';
import { getDashboardSummary } from '#lib/server/ringkasan.ts';
import type { PageServerLoad } from './$types';

const emptySummary: DashboardSummary = {
	todaySessions: [],
	recentAttendance: [],
	unpaidInvoices: [],
	activeTeams: []
};

/** `?keadaan=kosong|galat|memuat` memaksa satu keadaan tampilan, hanya saat pengembangan. */
async function forceState(forced: string | null) {
	if (forced === 'memuat') await new Promise((resolve) => setTimeout(resolve, 5000));
	if (forced === 'galat') throw new Error('Galat tiruan');
	return forced === 'kosong' ? emptySummary : undefined;
}

export const load: PageServerLoad = async ({ locals, url }) => {
	if (!locals.userId) error(401, 'Silakan masuk terlebih dahulu.');
	const db = await getDb();
	const club = await findAdminClub(db, locals.userId);
	if (!club) error(404, 'Akun ini belum terhubung ke klub mana pun.');

	const today = todayInJakarta();
	const summary = forceState(dev ? url.searchParams.get('keadaan') : null).then(
		(forced) => forced ?? getDashboardSummary(db, club.id, today)
	);
	// Mencegah unhandled rejection sebelum SvelteKit mengalirkan promise ini ke halaman.
	summary.catch(() => {});
	return { clubName: club.name, today, usesSampleData: usesLocalDatabase, summary };
};
