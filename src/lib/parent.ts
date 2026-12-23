import { attendanceStatuses, type AttendanceStatus } from './attendance.ts';
import type { Invoice } from './billing.ts';
import { dueLabel } from './format.ts';
import type { PastReport } from './report.ts';

/** Rentang hari untuk hitungan kehadiran di halaman utama orang tua. */
export const ATTENDANCE_DAYS = 30;

/** Rentang hari jadwal mendatang dan riwayat kehadiran di tab Jadwal & kehadiran. */
export const UPCOMING_DAYS = 30;
export const HISTORY_DAYS = 90;

export interface NextSession {
	id: string;
	title: string;
	teamName: string;
	/** YYYY-MM-DD */
	date: string;
	startTime: string;
	endTime: string;
	location: string | null;
	coachName: string | null;
}

/** Satu latihan yang sudah diabsen, dilihat dari sisi anak ini. */
export interface AttendedSession {
	id: string;
	title: string;
	teamName: string;
	date: string;
	startTime: string;
	status: AttendanceStatus;
}

export const countAttendance = (sessions: AttendedSession[]) =>
	attendanceStatuses.map(({ id, label }) => ({
		id,
		label,
		count: sessions.filter((s) => s.status === id).length
	}));

export interface ChildPayment {
	id: string;
	amount: number;
	/** YYYY-MM-DD */
	paidAt: string;
	method: 'tunai' | 'transfer';
}

/** Tagihan dari sisi orang tua. Catatan pengurus sengaja tidak ikut dikirim. */
export type ChildInvoice = Pick<
	Invoice,
	'id' | 'periodMonth' | 'periodYear' | 'amount' | 'paidAmount' | 'dueDate' | 'status'
> & { payments: ChildPayment[] };

export interface OpenInvoices {
	count: number;
	/** Sisa yang belum dibayar dari semua tagihan. */
	amount: number;
	/** Jatuh tempo paling awal. */
	dueDate: string;
}

/** Kontrak data Kartu Anak. */
export interface ChildProfile {
	id: string;
	name: string;
	teamName: string | null;
	clubName: string;
	isActive: boolean;
	/** Null hanya bila datanya tidak terbaca. */
	birthDate: string | null;
	/** Pembina kelompok anak ini. */
	coachName: string | null;
	level: string | null;
}

/** Kontrak data ringkasan satu anak di portal orang tua. */
export interface ChildOverview extends ChildProfile {
	nextSession: NextSession | null;
	/** Hanya sesi yang sudah diabsen dalam ATTENDANCE_DAYS hari terakhir. */
	attendance: { present: number; total: number };
	openInvoices: OpenInvoices | null;
	latestReport: PastReport | null;
}

export function openInvoiceLabel({ count, dueDate }: OpenInvoices, today: string) {
	const due = dueLabel(dueDate, today);
	return count > 1 ? `${count} tagihan. Yang paling awal: ${due.toLowerCase()}` : due;
}
