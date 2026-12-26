const normalize = (text: string) => text.trim().toLocaleLowerCase('id');

/** Pencarian nama tanpa membedakan huruf besar. Kata kunci kosong cocok dengan semua. */
export const matchesName = (name: string, search: string) =>
	normalize(name).includes(normalize(search));

export const statusOptions = [
	{ value: 'aktif', label: 'Aktif' },
	{ value: 'nonaktif', label: 'Nonaktif' },
	{ value: 'semua', label: 'Semua' }
];

/** Nilai yang tidak dikenal dianggap "aktif". */
export const readStatus = (status: string | null) =>
	statusOptions.find(({ value }) => value === status)?.value ?? 'aktif';
