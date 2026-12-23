import type { TodaySession } from './dashboard.ts';
import { addDays, isIsoDate, weekStart } from './format.ts';

/** Kontrak data halaman Jadwal. */
export interface ScheduledSession extends TodaySession {
	teamId: string;
	date: string;
	note: string | null;
	/** Jumlah anak hadir, null bila absensi belum diisi. */
	presentCount: number | null;
}

export interface TeamOption {
	id: string;
	name: string;
	coachId: string | null;
}

export interface CoachOption {
	id: string;
	name: string;
}

export interface ScheduleQuery {
	view: 'hari' | 'minggu';
	/** Tanggal acuan. Pada tampilan mingguan selalu hari Senin. */
	date: string;
	teamId: string | null;
}

const normalize = (query: ScheduleQuery): ScheduleQuery =>
	query.view === 'minggu' ? { ...query, date: weekStart(query.date) } : query;

export function parseScheduleQuery(params: URLSearchParams, today: string): ScheduleQuery {
	const date = params.get('tanggal') ?? '';
	return normalize({
		view: params.get('tampilan') === 'hari' ? 'hari' : 'minggu',
		date: isIsoDate(date) ? date : today,
		teamId: params.get('kelompok') || null
	});
}

/** Nilai bawaan tidak ditulis di alamat supaya tautannya pendek. */
export function scheduleHref(query: ScheduleQuery, today: string) {
	const { view, date, teamId } = normalize(query);
	const params = new URLSearchParams();
	if (view === 'hari') params.set('tampilan', 'hari');
	if (date !== (view === 'hari' ? today : weekStart(today))) params.set('tanggal', date);
	if (teamId) params.set('kelompok', teamId);
	return params.size > 0 ? `/jadwal?${params}` : '/jadwal';
}

export const scheduleDates = ({ view, date }: ScheduleQuery) =>
	view === 'hari' ? [date] : Array.from({ length: 7 }, (_, i) => addDays(date, i));

/** Pindah tampilan: ke harian memilih hari ini bila ada di minggu itu, selain itu hari Senin. */
export function switchView(query: ScheduleQuery, view: ScheduleQuery['view'], today: string) {
	const showToday = view === 'hari' && scheduleDates(query).includes(today);
	return normalize({ ...query, view, date: showToday ? today : query.date });
}

export type SessionState = 'diabsen' | 'perlu-diabsen' | 'belum-mulai' | 'akan-datang';

/** `now` berformat HH:MM waktu Jakarta. */
export function sessionState(
	session: Pick<ScheduledSession, 'date' | 'startTime' | 'attendanceRecorded'>,
	today: string,
	now: string
): SessionState {
	if (session.attendanceRecorded) return 'diabsen';
	if (session.date > today) return 'akan-datang';
	return session.date === today && session.startTime > now ? 'belum-mulai' : 'perlu-diabsen';
}
