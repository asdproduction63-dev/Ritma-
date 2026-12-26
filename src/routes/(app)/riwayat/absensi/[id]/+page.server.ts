import { error } from '@sveltejs/kit';
import { getAttendanceSheet } from '#lib/server/absensi.ts';
import { getAttendanceRecorders } from '#lib/server/arsip.ts';
import { requireAdminClub } from '#lib/server/guard.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, params }) => {
	const { db, club } = await requireAdminClub(locals);
	const sheet = await getAttendanceSheet(db, club.id, params.id);
	if (!sheet?.session.attendanceRecorded) error(404, 'Absensi latihan ini tidak ditemukan.');
	return { sheet, recorders: await getAttendanceRecorders(db, club.id, params.id) };
};
