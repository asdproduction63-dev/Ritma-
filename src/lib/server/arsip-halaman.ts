import { parseArchiveQuery, type ArchiveQuery } from '../archive.ts';
import { todayInJakarta } from '../format.ts';
import { getArchiveAthletes, getArchiveTeams } from './arsip.ts';
import type { Database } from './db/types.ts';
import { withForcedState } from './forced-state.ts';

/** Isi bersama ketiga halaman riwayat. Pilihan dari klub lain diabaikan. */
export async function loadArchive<T>(
	db: Database,
	clubId: string,
	url: URL,
	getYears: (db: Database, clubId: string) => Promise<number[]>,
	list: (db: Database, clubId: string, query: ArchiveQuery) => Promise<T[]>
) {
	const today = todayInJakarta();
	const [years, teams, athletes] = await Promise.all([
		getYears(db, clubId),
		getArchiveTeams(db, clubId),
		getArchiveAthletes(db, clubId)
	]);
	const options = { years, teams, athletes };
	const query = parseArchiveQuery(url.searchParams, options, today);
	const rows = withForcedState(url, [], () => list(db, clubId, query));
	// Mencegah unhandled rejection sebelum SvelteKit mengalirkan promise ini ke halaman.
	rows.catch(() => {});
	return { today, options, query, rows };
}
