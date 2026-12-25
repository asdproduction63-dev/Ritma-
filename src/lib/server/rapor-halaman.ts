import { error, fail, redirect } from '@sveltejs/kit';
import { todayInJakarta } from '../format.ts';
import { parseReportQuery, readReport, reportHref } from '../report.ts';
import type { Database } from './db/types.ts';
import { withForcedState } from './forced-state.ts';
import { getReportHistory, getReportSheet, getReportTeams, listReports, saveReport } from './rapor.ts';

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
		listReports(db, clubId, query, coachId)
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
	const sheet = await getReportSheet(db, clubId, athleteId, query.period, coachId);
	if (!sheet) error(404, 'Anak ini tidak ada di daftar rapor bulan itu.');
	return { today, query, sheet };
}

export async function saveReportForm(target: FormTarget, request: Request, base: string) {
	const body = await request.formData();
	// Formulir yang dibuka akhir bulan tetap masuk ke bulan yang tertulis di layar.
	const url = new URL(target.url);
	const period = body.get('bulan');
	if (typeof period === 'string') url.searchParams.set('bulan', period);
	const { db, clubId, athleteId, coachId } = target;
	const { today, query, sheet } = await loadReportForm({ ...target, url });
	const input = readReport(body, sheet);
	const saved = await saveReport(db, clubId, athleteId, query.period, input, coachId);
	if (!saved) return fail(400, { ...input });
	const href = reportHref(base, query, today);
	redirect(303, `${href}${href.includes('?') ? '&' : '?'}tersimpan=1`);
}

export async function loadReportHistory({ db, clubId, athleteId, url, coachId }: FormTarget) {
	const today = todayInJakarta();
	const history = await getReportHistory(db, clubId, athleteId, coachId);
	if (!history) error(404, 'Anak ini tidak ditemukan.');
	return {
		today,
		athlete: history.athlete,
		reports: await withForcedState(url, [], () => history.reports)
	};
}
