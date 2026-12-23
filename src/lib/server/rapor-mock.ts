import { aspects, reportPeriods, type Scores } from '../report.ts';

interface SampleReport {
	level: string | null;
	scores: Scores;
	note: string;
}

/**
 * Rapor tiruan sampai tabel rapor dibuat di tugas backend. Hanya untuk database lokal.
 * Isian baru disimpan di memori, jadi hilang saat server dimulai ulang.
 */
const store = globalThis as { ritmaReports?: Map<string, SampleReport> };
const saved = (store.ritmaReports ??= new Map());
const key = (athleteId: string, period: string) => `${athleteId} ${period}`;

export function sampleReport(athleteId: string, period: string): SampleReport | null {
	const own = saved.get(key(athleteId, period));
	if (own) return own;
	const seed = [...`${athleteId}${period}`].reduce((sum, c) => (sum * 31 + c.charCodeAt(0)) % 997, 7);
	if (seed % 5 < 2) return null;
	return {
		level: `Level ${(seed % 4) + 1}`,
		note: seed % 2 ? 'Catatan contoh: umpannya makin tepat, perlu melatih kaki kiri.' : '',
		scores: Object.fromEntries(aspects.map(({ id }, i) => [id, 2 + ((seed >> i) % 4)]))
	};
}

export const saveSample = (athleteId: string, period: string, report: SampleReport) =>
	void saved.set(key(athleteId, period), report);

/** Level dari rapor tiruan terbaru. */
export function sampleLevel(athleteId: string, today: string) {
	for (const period of reportPeriods(today)) {
		const level = sampleReport(athleteId, period)?.level;
		if (level) return level;
	}
	return null;
}
