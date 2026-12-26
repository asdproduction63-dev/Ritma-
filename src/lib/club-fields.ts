/** Kolom data klub, dipakai saat mendaftar dan saat mengubah profil. */
export const clubFields: {
	name: 'name' | 'sportType' | 'city' | 'address' | 'description';
	label: string;
	type?: 'area';
	optional?: boolean;
	hint?: string;
}[] = [
	{ name: 'name', label: 'Nama klub' },
	{ name: 'sportType', label: 'Jenis olahraga', hint: 'Misalnya futsal, basket, atau voli.' },
	{ name: 'city', label: 'Kota' },
	{ name: 'address', label: 'Alamat latihan', type: 'area', optional: true },
	{ name: 'description', label: 'Deskripsi singkat', type: 'area', optional: true }
];
