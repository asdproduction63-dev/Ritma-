export const MAX_LEVELS = 10;
const MAX_LENGTH = 40;
const defaultLevels = Array.from({ length: 5 }, (_, i) => `Level ${i + 1}`);

/**
 * Jenjang sebuah kelompok, dari yang terendah. Bisa ditulis sebagai daftar ("Pemula, Mahir")
 * atau rentang ("Level 1-5"). Kelompok tanpa jenjang memakai Level 1 sampai Level 5.
 */
export function parseLevels(text: string | null): string[] {
	const range = text?.trim().match(/^(\D*)(\d{1,3})\s*-\s*(\d{1,3})$/);
	if (range) {
		const [, prefix, from, to] = range;
		const count = Math.max(Number(to) - Number(from) + 1, 0);
		// Satu lebih banyak dari batas sudah cukup untuk menolak rentang yang terlalu panjang.
		return Array.from(
			{ length: Math.min(count, MAX_LEVELS + 1) },
			(_, i) => `${prefix}${Number(from) + i}`
		);
	}
	const names = (text ?? '').split(',').map((name) => name.trim().replace(/\s+/g, ' '));
	const levels = [...new Set(names.filter(Boolean))];
	return levels.length > 0 ? levels : defaultLevels;
}

/** Pesan kesalahan, atau null bila jenjangnya bisa dipakai. */
export function levelsError(text: string) {
	const levels = parseLevels(text);
	if (levels.length < 2) return 'Isi minimal dua level, pisahkan dengan koma.';
	if (levels.length > MAX_LEVELS) return `Paling banyak ${MAX_LEVELS} level.`;
	return levels.some((l) => l.length > MAX_LENGTH)
		? `Nama satu level paling panjang ${MAX_LENGTH} huruf.`
		: null;
}
