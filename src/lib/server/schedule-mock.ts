import type { AttendanceRecords, AttendanceSheet, AttendanceStatus } from '../attendance.ts';
import { addDays, isIsoDate, weekStart } from '../format.ts';
import type { CoachOption, ScheduledSession, TeamOption } from '../schedule.ts';
import type { SessionInput } from '../session-form.ts';

// TODO: ganti dengan kueri database yang disaring club_id saat task backend dikerjakan.

const U10 = { teamId: 'u10', teamName: 'U-10 Futsal', coachName: 'Pelatih A', location: 'Lapangan 1', athleteCount: 14 };
const U13 = { teamId: 'u13', teamName: 'U-13 Futsal', coachName: 'Pelatih B', location: 'Lapangan 1', athleteCount: 16 };
const BASKET = { teamId: 'basket', teamName: 'Senior Basket', coachName: 'Pelatih C', location: 'GOR utama', athleteCount: 12 };

const pattern = [
	{ ...U13, day: 0, title: 'Latihan menyerang', startTime: '15:30', endTime: '17:00', note: null },
	{ ...BASKET, day: 1, title: 'Latihan tembakan', startTime: '19:00', endTime: '21:00', note: null },
	{ ...U10, day: 2, title: 'Passing dan kontrol bola', startTime: '07:00', endTime: '08:30', note: null },
	{ ...U13, day: 2, title: 'Latihan bertahan', startTime: '15:30', endTime: '17:00', note: 'Bawa rompi latihan.' },
	{ ...U13, day: 4, title: 'Latihan fisik', startTime: '15:30', endTime: '17:00', note: null },
	{ ...U10, day: 5, title: 'Gim internal', startTime: '07:00', endTime: '08:30', note: null },
	{ ...BASKET, day: 5, title: 'Gim internal', startTime: '19:00', endTime: '21:00', note: null }
];

/** Jadwal tiruan hanya terisi sampai dua minggu ke depan, supaya minggu kosong juga bisa dilihat. */
function mockWeek(start: string, today: string): ScheduledSession[] {
	if (start > addDays(today, 14)) return [];
	return pattern.map(({ day, ...session }) => {
		const date = addDays(start, day);
		const attendanceRecorded = date < today && day !== 1;
		return {
			...session,
			id: `${date}-${session.startTime.replace(':', '')}`,
			date,
			attendanceRecorded,
			presentCount: attendanceRecorded ? session.athleteCount - 2 : null
		};
	});
}

export const mockCoaches: CoachOption[] = [
	{ id: 'pelatih-a', name: 'Pelatih A' },
	{ id: 'pelatih-b', name: 'Pelatih B' },
	{ id: 'pelatih-c', name: 'Pelatih C' }
];

export const mockTeams: TeamOption[] = [U10, U13, BASKET]
	.map(({ teamId, teamName, coachName }) => ({
		id: teamId,
		name: teamName,
		coachId: mockCoaches.find((c) => c.name === coachName)?.id ?? null
	}))
	.sort((a, b) => a.name.localeCompare(b.name, 'id'));

// Disimpan di globalThis supaya jadwal yang baru dibuat bertahan saat HMR. Hilang saat server dimatikan.
const store = globalThis as typeof globalThis & {
	ritmaMockSessions?: ScheduledSession[];
	ritmaMockAttendance?: Map<string, AttendanceRecords>;
};
const created = () => (store.ritmaMockSessions ??= []);
const saved = () => (store.ritmaMockAttendance ??= new Map());

export function mockCreateSession(input: SessionInput) {
	const team = [U10, U13, BASKET].find((t) => t.teamId === input.teamId);
	if (!team) throw new Error('Kelompok tidak dikenal.');
	const { coachId, ...rest } = input;
	created().push({
		...rest,
		id: crypto.randomUUID(),
		teamName: team.teamName,
		athleteCount: team.athleteCount,
		coachName: mockCoaches.find((c) => c.id === coachId)?.name ?? null,
		attendanceRecorded: false,
		presentCount: null
	});
}

export function mockSchedule(dates: string[], teamId: string | null, today: string) {
	return [...mockWeek(weekStart(dates[0]), today), ...created()]
		.filter((s) => dates.includes(s.date) && (teamId === null || s.teamId === teamId))
		.map((s) => {
			const records = saved().get(s.id);
			if (!records) return s;
			const presentCount = Object.values(records).filter((r) => r === 'hadir').length;
			return { ...s, attendanceRecorded: true, presentCount };
		})
		.sort((a, b) => (a.date + a.startTime).localeCompare(b.date + b.startTime));
}

export function mockAttendanceSheet(id: string, today: string): AttendanceSheet | undefined {
	const date = created().find((s) => s.id === id)?.date ?? id.slice(0, 10);
	if (!isIsoDate(date)) return undefined;
	const session = mockSchedule([date], null, today).find((s) => s.id === id);
	if (!session) return undefined;

	const athletes = Array.from({ length: session.athleteCount }, (_, i) => ({
		id: `${session.teamId}-${i + 1}`,
		name: `Anak Contoh ${i + 1}`
	}));
	const sample = (i: number): AttendanceStatus => (i === 3 ? 'izin' : i === 8 ? 'sakit' : 'hadir');
	const records =
		saved().get(id) ??
		(session.attendanceRecorded
			? Object.fromEntries(athletes.map((a, i) => [a.id, sample(i)]))
			: {});
	return { session, athletes, records };
}

export function mockSaveAttendance(id: string, records: AttendanceRecords) {
	saved().set(id, records);
}
