import { error } from '@sveltejs/kit';
import { todayInJakarta } from '#lib/format.ts';
import { reportHref, reportPeriods } from '#lib/report.ts';
import { requireAdminClub } from '#lib/server/guard.ts';
import { getReport, getReportSheet } from '#lib/server/rapor.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, params }) => {
	const { db, club } = await requireAdminClub(locals);
	const { id, period } = params;
	const report = await getReport(db, club.id, id, period);
	if (!report) error(404, 'Rapor ini tidak ditemukan.');
	const today = todayInJakarta();
	// Aturannya sama dengan halaman isi rapor, supaya tautannya tidak berujung 404.
	const editable =
		reportPeriods(today).includes(period) && (await getReportSheet(db, club.id, id, period));
	return {
		report,
		historyHref: `/rapor/${id}/riwayat`,
		editHref: editable ? reportHref(`/rapor/${id}`, { period, teamId: null }, today) : null
	};
};
