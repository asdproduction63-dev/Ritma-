import { error, fail, redirect } from '@sveltejs/kit';
import { todayInJakarta } from '../format.ts';
import {
	MAX_NOTE,
	missingAspects,
	parseReportQuery,
	readLevel,
	readNote,
	readScores,
	reportHref
} from '../report.ts';
import { usesLocalDatabase } from './db/index.ts';
import type { Database } from './db/types.ts';
import { withForcedState } from './forced-state.ts';
import { saveSample } from './rapor-mock.ts';
import { getReportHistory, getReportSheet, getReportTeams, listReports } from './rapor.ts';

/** Isi halaman utama rapor. `coachId` wajib diisi bila yang membuka adalah pelatih. */
export async function loadReportPage(db: Database, clubId: string, url: URL, coachId?: string) {
	const today = todayInJakarta();
	const parsed = parseReportQuery(url.searchParams, today);
	const teams = await getReportTeams(db, clubId, coachId);
	const query = {
		...parsed,
		teamId: teams.some((t) => t.id === parsed.teamId) ? parsed.teamId : null
	};
	const rows = withForcedState(url, [], () =>
		listReports(db, clubId, query, { coachId, sample: usesLocalDatabase })
	);
	// Mencegah unhandled rejection sebelum SvelteKit mengalirkan promise ini ke halaman.
	rows.catch(() => {});
	return { today, teams, query, rows, justSaved: url.searchParams.has('tersimpan') };
}

interface FormTarget {
	db: Database;
	clubId: string;
	athleteId: string;
	url: URL;
	coachId?: string;
}

export async function loadReportForm({ db, clubId, athleteId, url, coachId }: FormTarget) {
	const today = todayInJakarta();
	const query = parseReportQuery(url.searchParams, today);
	const scope = { coachId, sample: usesLocalDatabase };
	const sheet = await getReportSheet(db, clubId, athleteId, query.period, scope);
	if (!sheet) error(404, 'Anak ini tidak ada di daftar rapor bulan itu.');
	return { today, query, sheet };
}

/** Sementara hanya menyimpan ke memori di database lokal, sampai tabel rapor dibuat. */
export async function saveReportForm(target: FormTarget, request: Request, base: string) {
	const { today, query, sheet } = await loadReportForm(target);
	const body = await request.formData();
	const scores = readScores(body);
	const level = readLevel(body, sheet);
	const note = readNote(body);
	if (missingAspects(scores).length > 0 || !level || note.length > MAX_NOTE) {
		return fail(400, { scores, level, note });
	}
	if (!usesLocalDatabase) error(503, 'Rapor belum bisa disimpan.');
	saveSample(sheet.athleteId, query.period, { scores, level, note });
	const href = reportHref(base, query, today);
	redirect(303, `${href}${href.includes('?') ? '&' : '?'}tersimpan=1`);
}

export async function loadReportHistory({ db, clubId, athleteId, url, coachId }: FormTarget) {
	const today = todayInJakarta();
	const scope = { coachId, sample: usesLocalDatabase };
	const history = await getReportHistory(db, clubId, athleteId, today, scope);
	if (!history) error(404, 'Anak ini tidak ditemukan.');
	return {
		today,
		athlete: history.athlete,
		reports: await withForcedState(url, [], () => history.reports)
	};
}
