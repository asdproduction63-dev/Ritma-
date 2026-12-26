import type { AttendanceStatus } from './attendance.ts';
import { billingTotals, type Invoice } from './billing.ts';
import { monthYear } from './format.ts';
import type { ChildPayment } from './parent.ts';
import { lastDay } from './report.ts';

export interface ArchiveQuery {
	year: number;
	/** 1 sampai 12, null berarti semua bulan. */
	month: number | null;
	teamId: string | null;
	athleteId: string | null;
}

export interface ArchiveOptions {
	/** Terbaru dulu. */
	years: number[];
	teams: { id: string; name: string }[];
	athletes: { id: string; name: string; teamId: string | null }[];
}

/** Anak yang bisa dipilih: semua, atau hanya isi kelompok yang sedang dipilih. */
export const athletesIn = ({ athletes }: Pick<ArchiveOptions, 'athletes'>, teamId: string | null) =>
	teamId ? athletes.filter((a) => a.teamId === teamId) : athletes;

/** Pilihan yang kosong atau tidak dikenal kembali ke tahun terbaru yang ada datanya dan "semua". */
export function parseArchiveQuery(
	params: URLSearchParams,
	options: ArchiveOptions,
	today: string
): ArchiveQuery {
	const { years, teams } = options;
	const year = Number(params.get('tahun'));
	const month = Number(params.get('bulan'));
	const teamId = teams.find((t) => t.id === params.get('kelompok'))?.id ?? null;
	return {
		year: years.includes(year) ? year : (years[0] ?? Number(today.slice(0, 4))),
		month: Number.isInteger(month) && month >= 1 && month <= 12 ? month : null,
		teamId,
		athleteId: athletesIn(options, teamId).find((a) => a.id === params.get('anak'))?.id ?? null
	};
}

export function archiveHref(
	base: string,
	{ year, month, teamId, athleteId }: Partial<ArchiveQuery> & { year: number }
) {
	const params = new URLSearchParams({ tahun: String(year) });
	if (month) params.set('bulan', String(month));
	if (teamId) params.set('kelompok', teamId);
	if (athleteId) params.set('anak', athleteId);
	return `${base}?${params}`;
}

/** Kembali dari halaman detail ke daftar dengan saringan yang tadi dipakai. */
export const archiveBackHref = (
	base: string,
	params: Pick<URLSearchParams, 'has' | 'toString'>,
	year: number
) =>
	params.has('tahun') ? `${base}?${params}` : archiveHref(base, { year });

/** Tanggal pertama dan terakhir dari tahun atau bulan yang dipilih. */
export function archiveRange({ year, month }: Pick<ArchiveQuery, 'year' | 'month'>) {
	const key = (m: number) => `${year}-${String(m).padStart(2, '0')}`;
	return { from: `${key(month ?? 1)}-01`, to: lastDay(key(month ?? 12)) };
}

/** Mengelompokkan per bulan (YYYY-MM), terbaru dulu. Urutan di dalam bulan tidak diubah. */
export function byMonth<T>(rows: T[], monthOf: (row: T) => string) {
	const months = new Map<string, T[]>();
	for (const row of rows) {
		const month = monthOf(row);
		months.set(month, [...(months.get(month) ?? []), row]);
	}
	return [...months]
		.sort(([a], [b]) => b.localeCompare(a))
		.map(([month, items]) => {
			const [year, number] = month.split('-').map(Number);
			return { month, label: monthYear(number, year), items };
		});
}

export interface ArchivedSession {
	id: string;
	date: string;
	startTime: string;
	title: string;
	teamName: string;
	counts: Record<AttendanceStatus, number>;
}

export type ArchivedInvoice = Invoice & { payments: ChildPayment[] };

export const paidPercent = (invoices: Invoice[], today: string) => {
	const { billed, paid } = billingTotals(invoices, today);
	return { billed, paid, percent: billed === 0 ? 0 : Math.floor((paid / billed) * 100) };
};

export interface ArchivedReport {
	id: string;
	athleteId: string;
	athleteName: string;
	teamName: string | null;
	/** YYYY-MM */
	period: string;
	level: string;
	average: number;
}

/** Persen hadir dari semua catatan, bukan rata-rata persen tiap sesi. */
export function attendanceRate(sessions: Pick<ArchivedSession, 'counts'>[]) {
	let present = 0;
	let total = 0;
	for (const { counts } of sessions) {
		present += counts.hadir;
		total += counts.hadir + counts.izin + counts.sakit + counts.alpa;
	}
	return { present, total, percent: total === 0 ? null : Math.round((present / total) * 100) };
}
