import { error, json } from '@sveltejs/kit';
import { todayInJakarta } from '#lib/format.ts';
import { MAX_NOTE, missingAspects, reportFromJson, reportPeriods } from '#lib/report.ts';
import type { Database } from '#lib/server/db/types.ts';
import { requireClubAdmin } from '#lib/server/guard.ts';
import { getReportSheet, saveReport } from '#lib/server/rapor.ts';
import type { RequestHandler } from './$types';

/** `?bulan=YYYY-MM`, bulan ini bila tidak diisi. */
async function findSheet(db: Database, clubId: string, athleteId: string, url: URL) {
	const periods = reportPeriods(todayInJakarta());
	const period = url.searchParams.get('bulan') ?? periods[0];
	if (!periods.includes(period)) error(400, 'Rapor hanya untuk bulan ini sampai setahun ke belakang.');
	const sheet = await getReportSheet(db, clubId, athleteId, period);
	if (!sheet) error(404, 'Anak ini tidak ada di daftar rapor bulan itu.');
	return { period, sheet };
}

export const GET: RequestHandler = async ({ locals, params, url }) => {
	const db = await requireClubAdmin(locals, params.clubId);
	const { period, sheet } = await findSheet(db, params.clubId, params.athleteId, url);
	return json({ period, ...sheet });
};

/** Menerima `{ "scores": { "<aspek>": 1-5 }, "level": "...", "note": "..." }`. Semua aspek wajib dinilai. */
export const PUT: RequestHandler = async ({ locals, params, request, url }) => {
	const { clubId, athleteId } = params;
	const db = await requireClubAdmin(locals, clubId);
	const { period, sheet } = await findSheet(db, clubId, athleteId, url);
	const body: unknown = await request.json().catch(() => error(400, 'Isi permintaan harus JSON.'));
	const input = reportFromJson(body, sheet);
	if (!(await saveReport(db, clubId, athleteId, period, input))) {
		const errors = {
			scores: missingAspects(input.scores),
			level: input.level ? null : `Pilih salah satu: ${sheet.levels.join(', ')}.`,
			note: input.note.length > MAX_NOTE ? `Paling panjang ${MAX_NOTE} huruf.` : null
		};
		return json({ message: 'Ada isian yang perlu diperbaiki.', errors }, { status: 400 });
	}
	return json({ period, ...(await getReportSheet(db, clubId, athleteId, period)) });
};
