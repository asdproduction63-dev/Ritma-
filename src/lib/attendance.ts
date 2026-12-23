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

function pickRecords(athleteIds: string[], valueOf: (id: string) => unknown) {
	const records: AttendanceRecords = {};
	for (const id of athleteIds) {
		const value = valueOf(id);
		if (isStatus(value)) records[id] = value;
	}
	return records;
}

/** Hanya membaca anak yang ada di `athleteIds`, jadi id asing dari peramban diabaikan. */
export const readAttendance = (form: FormData, athleteIds: string[]) =>
	pickRecords(athleteIds, (id) => form.get(statusField(id)));

/** Isi JSON dari API: `{ records: { [id anak]: status } }`. */
export function attendanceFromJson(body: unknown, athleteIds: string[]) {
	const { records } = (body ?? {}) as { records?: unknown };
	const source = new Map(Object.entries(records ?? {}));
	return pickRecords(athleteIds, (id) => source.get(id));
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

export interface AttendanceSummary {
	total: number;
	present: number;
	/** 0 sampai 100, null bila absensi belum diisi. */
	percent: number | null;
	/** Selalu keempat status, urut seperti di `attendanceStatuses`. */
	groups: { id: AttendanceStatus; label: string; names: string[] }[];
}

export function attendanceSummary({ athletes, records }: AttendanceSheet): AttendanceSummary {
	const groups = attendanceStatuses.map(({ id, label }) => ({
		id,
		label,
		names: athletes.filter((a) => records[a.id] === id).map((a) => a.name)
	}));
	const present = groups[0].names.length;
	const recorded = groups.some((g) => g.names.length > 0);
	return {
		total: athletes.length,
		present,
		percent: recorded ? Math.round((present / athletes.length) * 100) : null,
		groups
	};
}
