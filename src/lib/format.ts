const rupiahFormat = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 });

/** Ejaan baku Indonesia: "Rp" menempel pada angka, tanpa spasi. */
export const rupiah = (value: number) =>
	`${value < 0 ? '-' : ''}Rp${rupiahFormat.format(Math.abs(value))}`;

const asDate = (iso: string) => new Date(`${iso}T00:00:00Z`);

const formatDate = (iso: string, options: Intl.DateTimeFormatOptions) =>
	new Intl.DateTimeFormat('id-ID', { ...options, timeZone: 'UTC' }).format(asDate(iso));

export const longDate = (iso: string) =>
	formatDate(iso, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

/** Tahun hanya ditulis bila berbeda dari tahun `today`. */
export const shortDate = (iso: string, today: string) =>
	formatDate(iso, {
		day: 'numeric',
		month: 'short',
		year: iso.slice(0, 4) === today.slice(0, 4) ? undefined : 'numeric'
	});

export const monthYear = (month: number, year: number) =>
	formatDate(`${year}-${String(month).padStart(2, '0')}-01`, { month: 'long', year: 'numeric' });

export const addDays = (iso: string, days: number) =>
	new Date(asDate(iso).getTime() + days * 86_400_000).toISOString().slice(0, 10);

export const daysBetween = (from: string, to: string) =>
	Math.round((asDate(to).getTime() - asDate(from).getTime()) / 86_400_000);

export const todayInJakarta = (now = new Date()) =>
	new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(now);

export function pastDate(iso: string, today: string) {
	const ago = daysBetween(iso, today);
	if (ago === 0) return 'hari ini';
	if (ago === 1) return 'kemarin';
	return shortDate(iso, today);
}

export function dueLabel(dueDate: string, today: string) {
	const late = daysBetween(dueDate, today);
	if (late > 0) return `Terlambat ${late} hari`;
	if (late === 0) return 'Jatuh tempo hari ini';
	if (late === -1) return 'Jatuh tempo besok';
	return `Jatuh tempo ${shortDate(dueDate, today)}`;
}
