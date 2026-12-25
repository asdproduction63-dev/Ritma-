import { monthYear } from './format.ts';

export const MAX_SCORE = 5;

export const scoreScale = [
	{ value: 1, label: 'Perlu banyak latihan' },
	{ value: 2, label: 'Mulai bisa' },
	{ value: 3, label: 'Cukup' },
	{ value: 4, label: 'Baik' },
	{ value: 5, label: 'Sangat baik' }
] as const;

export const aspects = [
	{ id: 'teknik', label: 'Teknik dasar' },
	{ id: 'kebugaran', label: 'Kebugaran' },
	{ id: 'kerja-sama', label: 'Kerja sama' },
	{ id: 'disiplin', label: 'Disiplin' }
] as const;

export type AspectId = (typeof aspects)[number]['id'];
/** Aspek yang belum dinilai tidak ada di sini. */
export type Scores = Partial<Record<AspectId, number>>;

export const scoreField = (aspect: AspectId) => `skor-${aspect}`;

/** Nilai di luar 1 sampai 5 dan aspek asing diabaikan. */
export function readScores(form: FormData): Scores {
	const scores: Scores = {};
	for (const { id } of aspects) {
		const value = form.get(scoreField(id));
		const step = scoreScale.find((s) => String(s.value) === value);
		if (step) scores[id] = step.value;
	}
	return scores;
}

/** Null bila levelnya tidak termasuk jenjang kelompok. Level lama yang sudah tersimpan tetap diterima. */
export function readLevel(form: FormData, { levels, level }: Pick<ReportSheet, 'levels' | 'level'>) {
	const value = form.get('level');
	return [...levels, level].find((l) => l !== null && l === value) ?? null;
}

export const MAX_NOTE = 1000;

/** Baris baru dari peramban (CRLF) disamakan supaya hitungan hurufnya sama dengan di layar. */
export function readNote(form: FormData) {
	const value = form.get('note');
	return typeof value === 'string' ? value.replace(/\r\n?/g, '\n').trim() : '';
}

export interface ReportInput {
	scores: Scores;
	level: string | null;
	note: string;
}

export const readReport = (form: FormData, sheet: Pick<ReportSheet, 'levels' | 'level'>): ReportInput => ({
	scores: readScores(form),
	level: readLevel(form, sheet),
	note: readNote(form)
});

/** Isian JSON diperiksa dengan aturan yang sama seperti formulir. */
export function reportFromJson(body: unknown, sheet: Pick<ReportSheet, 'levels' | 'level'>) {
	const { scores, level, note } = Object(body) as Record<string, unknown>;
	const form = new FormData();
	for (const { id } of aspects) form.set(scoreField(id), String(Object(scores)[id]));
	if (typeof level === 'string') form.set('level', level);
	if (typeof note === 'string') form.set('note', note);
	return readReport(form, sheet);
}

export const missingAspects = (scores: Scores) =>
	aspects.filter(({ id }) => scores[id] === undefined).map(({ id }) => id);

/** Null bila belum ada satu pun aspek yang dinilai. */
export function averageScore(scores: Scores) {
	const values = Object.values(scores);
	return values.length > 0 ? values.reduce((sum, v) => sum + v, 0) / values.length : null;
}

/** Kontrak data halaman utama Rapor. */
export interface ReportRow {
	athleteId: string;
	name: string;
	teamName: string | null;
	/** Null bila rapor bulan ini belum diisi. */
	report: { level: string | null; average: number } | null;
}

/** Kontrak data formulir rapor satu anak. */
export interface ReportSheet {
	athleteId: string;
	name: string;
	teamName: string | null;
	scores: Scores;
	/** Jenjang kelompok anak ini, dari yang terendah. */
	levels: string[];
	/** Level di rapor ini, atau level terakhir anak bila rapornya belum diisi. */
	level: string | null;
	/** Catatan pelatih untuk bulan ini, kosong bila belum ditulis. */
	note: string;
	filled: boolean;
}

export interface PastReport {
	/** YYYY-MM */
	period: string;
	level: string | null;
	scores: Scores;
	average: number;
	note: string;
}

/** Kontrak data halaman riwayat rapor. */
export interface ReportHistory {
	athlete: { id: string; name: string; teamName: string | null; isActive: boolean };
	/** Terbaru lebih dulu. */
	reports: PastReport[];
}

export interface ReportQuery {
	/** YYYY-MM */
	period: string;
	teamId: string | null;
}

const MONTHS_BACK = 12;

/** Bulan ini lebih dulu, lalu mundur satu tahun. Rapor bulan depan belum bisa diisi. */
export function reportPeriods(today: string) {
	const [year, month] = today.split('-').map(Number);
	return Array.from({ length: MONTHS_BACK + 1 }, (_, i) =>
		new Date(Date.UTC(year, month - 1 - i, 1)).toISOString().slice(0, 7)
	);
}

export function parseReportQuery(params: URLSearchParams, today: string): ReportQuery {
	const periods = reportPeriods(today);
	return {
		period: periods.find((p) => p === params.get('bulan')) ?? periods[0],
		teamId: params.get('kelompok') || null
	};
}

export function reportHref(base: string, { period, teamId }: ReportQuery, today: string) {
	const params = new URLSearchParams();
	if (period !== today.slice(0, 7)) params.set('bulan', period);
	if (teamId) params.set('kelompok', teamId);
	return params.size > 0 ? `${base}?${params}` : base;
}

export const periodLabel = (period: string) => {
	const [year, month] = period.split('-').map(Number);
	return monthYear(month, year);
};

export const lastDay = (period: string) => {
	const [year, month] = period.split('-').map(Number);
	return new Date(Date.UTC(year, month, 0)).toISOString().slice(0, 10);
};

const scoreFormat = new Intl.NumberFormat('id-ID', {
	minimumFractionDigits: 1,
	maximumFractionDigits: 1
});
export const scoreLabel = (score: number) => scoreFormat.format(score);
