import { z } from 'zod';
import { isIsoDate } from './format.ts';

const time = (message: string) => z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, message);
const optionalText = (max: number, message: string) =>
	z
		.string()
		.trim()
		.max(max, message)
		.transform((value) => value || null);

/** Aturan yang sama dipakai di browser dan di server. */
export const sessionSchema = z
	.object({
		teamId: z.string().min(1, 'Pilih kelompok yang berlatih.'),
		coachId: z.string().transform((value) => value || null),
		title: z
			.string()
			.trim()
			.min(1, 'Isi judul latihan, misalnya "Latihan passing".')
			.max(100, 'Judul paling panjang 100 huruf.'),
		date: z.string().refine(isIsoDate, 'Pilih tanggal latihan.'),
		startTime: time('Isi jam mulai, misalnya 15:30.'),
		endTime: time('Isi jam selesai, misalnya 17:00.'),
		location: optionalText(100, 'Lokasi paling panjang 100 huruf.'),
		note: optionalText(500, 'Catatan paling panjang 500 huruf.')
	})
	.refine((s) => s.endTime > s.startTime, {
		path: ['endTime'],
		message: 'Jam selesai harus setelah jam mulai.',
		// Tetap diperiksa walau kolom lain masih salah, supaya semua kesalahan muncul sekaligus.
		when: ({ issues }) => !issues.some((i) => i.path?.[0] === 'startTime' || i.path?.[0] === 'endTime')
	});

export type SessionInput = z.output<typeof sessionSchema>;
export type SessionField = keyof SessionInput;
export type SessionValues = Record<SessionField, string>;
export type SessionErrors = Partial<Record<SessionField, string>>;

/** Urutan sama dengan urutan kolom di layar, dipakai untuk memfokuskan kesalahan pertama. */
export const sessionFields: SessionField[] = [
	'teamId',
	'coachId',
	'title',
	'date',
	'startTime',
	'endTime',
	'location',
	'note'
];

export function readSessionValues(form: FormData): SessionValues {
	const read = (name: SessionField) => {
		const value = form.get(name);
		return typeof value === 'string' ? value : '';
	};
	return Object.fromEntries(sessionFields.map((name) => [name, read(name)])) as SessionValues;
}

/** Isi JSON dari API. Nilai yang bukan teks dianggap kosong. */
export function sessionValuesFromJson(body: unknown): SessionValues {
	const source = (typeof body === 'object' && body !== null ? body : {}) as Record<string, unknown>;
	const read = (value: unknown) => (typeof value === 'string' ? value : '');
	return Object.fromEntries(
		sessionFields.map((name) => [name, read(source[name])])
	) as SessionValues;
}

export function validateSession(
	values: SessionValues
): { data: SessionInput; errors: null } | { data: null; errors: SessionErrors } {
	const result = sessionSchema.safeParse(values);
	if (result.success) return { data: result.data, errors: null };
	const errors: SessionErrors = {};
	for (const issue of result.error.issues) errors[issue.path[0] as SessionField] ??= issue.message;
	return { data: null, errors };
}
