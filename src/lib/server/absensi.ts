import { and, eq, lte, ne, sql } from 'drizzle-orm';
import {
	missingAthletes,
	type AttendanceRecords,
	type AttendanceSheet
} from '../attendance.ts';
import { athletes, attendances } from './db/schema.ts';
import type { Database } from './db/types.ts';
import { getSession } from './jadwal.ts';

const byName = (a: { name: string }, b: { name: string }) =>
	a.name.localeCompare(b.name, 'id', { numeric: true });

/**
 * Sesi yang sudah diabsen menampilkan anak yang tercatat saat itu, supaya riwayat tidak berubah
 * ketika anak pindah kelompok atau berhenti. Sesi lain memakai isi kelompok sekarang.
 */
export async function getAttendanceSheet(
	db: Database,
	clubId: string,
	sessionId: string,
	/** Diisi bila yang membuka adalah pelatih. */
	coachId?: string
): Promise<AttendanceSheet | undefined> {
	const session = await getSession(db, clubId, sessionId, coachId);
	if (!session) return undefined;

	if (session.attendanceRecorded) {
		const rows = await db
			.select({ id: athletes.id, name: athletes.fullName, status: attendances.status })
			.from(attendances)
			.innerJoin(athletes, eq(athletes.id, attendances.athleteId))
			.where(eq(attendances.sessionId, sessionId));
		return {
			session,
			athletes: rows.map(({ id, name }) => ({ id, name })).sort(byName),
			records: Object.fromEntries(rows.map((r) => [r.id, r.status]))
		};
	}
	const roster = await db
		.select({ id: athletes.id, name: athletes.fullName })
		.from(athletes)
		.where(
			and(
				eq(athletes.clubId, clubId),
				eq(athletes.teamId, session.teamId),
				eq(athletes.status, 'aktif'),
				lte(athletes.joinedAt, session.date)
			)
		);
	return { session, athletes: roster.sort(byName), records: {} };
}

export type SaveAttendanceResult = 'tersimpan' | 'belum-harinya' | 'belum-lengkap';

/** `sheet` harus berasal dari `getAttendanceSheet`, yang sudah memastikan sesi ini milik klubnya. */
export async function saveAttendance(
	db: Database,
	userId: string | null,
	{ session, athletes: roster }: AttendanceSheet,
	records: AttendanceRecords,
	today: string
): Promise<SaveAttendanceResult> {
	if (session.date > today) return 'belum-harinya';
	const ids = roster.map((a) => a.id);
	if (ids.length === 0 || missingAthletes(records, ids).length > 0) return 'belum-lengkap';

	// Satu perintah, jadi tersimpan semua atau tidak sama sekali.
	await db
		.insert(attendances)
		.values(
			ids.map((athleteId) => ({
				sessionId: session.id,
				athleteId,
				status: records[athleteId],
				recordedBy: userId
			}))
		)
		.onConflictDoUpdate({
			target: [attendances.sessionId, attendances.athleteId],
			set: {
				status: sql`excluded.status`,
				recordedBy: sql`excluded.recorded_by`,
				recordedAt: sql`now()`
			},
			// Pencatat dan waktu hanya berganti untuk anak yang statusnya memang diubah.
			setWhere: ne(attendances.status, sql`excluded.status`)
		});
	return 'tersimpan';
}
