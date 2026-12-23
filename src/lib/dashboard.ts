/** Kontrak data halaman Ringkasan Klub. Tanggal memakai YYYY-MM-DD, uang dalam rupiah. */
export interface TodaySession {
	id: string;
	title: string;
	teamName: string;
	coachName: string | null;
	location: string | null;
	startTime: string;
	endTime: string;
	athleteCount: number;
	attendanceRecorded: boolean;
}

export interface SessionAttendance {
	sessionId: string;
	teamName: string;
	date: string;
	present: number;
	total: number;
}

export interface UnpaidInvoice {
	id: string;
	athleteName: string;
	teamName: string | null;
	periodMonth: number;
	periodYear: number;
	amount: number;
	paidAmount: number;
	dueDate: string;
}

/** `id` null berarti anak aktif yang belum masuk kelompok. */
export interface ActiveTeam {
	id: string | null;
	name: string;
	athleteCount: number;
}

export interface DashboardSummary {
	todaySessions: TodaySession[];
	/** Terbaru lebih dulu. */
	recentAttendance: SessionAttendance[];
	/** Jatuh tempo paling lama lebih dulu. */
	unpaidInvoices: UnpaidInvoice[];
	activeTeams: ActiveTeam[];
}
