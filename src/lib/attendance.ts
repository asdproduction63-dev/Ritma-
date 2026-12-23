import type { ScheduledSession } from './schedule.ts';

export const attendanceStatuses = [
	{ id: 'hadir', label: 'Hadir' },
	{ id: 'izin', label: 'Izin' },
	{ id: 'sakit', label: 'Sakit' },
	{ id: 'alpa', label: 'Alpa' }
] as const;

export type AttendanceStatus = (typeof attendanceStatuses)[number]['id'];
/** Status per id anak. Anak yang belum diisi tidak ada di sini. */
export type AttendanceRecords = Record<string, AttendanceStatus>;

/** Kontrak data halaman Absensi. */
export interface AttendanceSheet {
	session: ScheduledSession;
	athletes: { id: string; name: string }[];
	records: AttendanceRecords;
}

export const statusField = (athleteId: string) => `status-${athleteId}`;

const isStatus = (value: unknown): value is AttendanceStatus =>
	attendanceStatuses.some((s) => s.id === value);

/** Hanya membaca anak yang ada di `athleteIds`, jadi id asing dari peramban diabaikan. */
export function readAttendance(form: FormData, athleteIds: string[]): AttendanceRecords {
	const records: AttendanceRecords = {};
	for (const id of athleteIds) {
		const value = form.get(statusField(id));
		if (isStatus(value)) records[id] = value;
	}
	return records;
}

export const missingAthletes = (records: AttendanceRecords, athleteIds: string[]) =>
	athleteIds.filter((id) => !(id in records));

/** Contoh: "12 hadir, 1 izin, 1 sakit". Status tanpa anak tidak disebut. */
export function summarizeAttendance(records: AttendanceRecords) {
	const values = Object.values(records);
	return attendanceStatuses
		.map(({ id }) => ({ id, count: values.filter((v) => v === id).length }))
		.filter(({ count }) => count > 0)
		.map(({ id, count }) => `${count} ${id}`)
		.join(', ');
}
