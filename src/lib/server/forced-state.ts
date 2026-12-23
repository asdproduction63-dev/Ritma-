import { dev } from '$app/env';

/** `?keadaan=kosong|galat|memuat` memaksa satu keadaan tampilan, hanya saat pengembangan. */
export async function withForcedState<T>(url: URL, empty: T, load: () => T | Promise<T>): Promise<T> {
	const forced = dev ? url.searchParams.get('keadaan') : null;
	if (forced === 'memuat') await new Promise((resolve) => setTimeout(resolve, 5000));
	if (forced === 'galat') throw new Error('Galat tiruan');
	return forced === 'kosong' ? empty : load();
}
