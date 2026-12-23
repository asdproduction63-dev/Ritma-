import { defineEnvVars } from '@sveltejs/kit/env';

export const variables = defineEnvVars({
	/** Wajib di produksi. Bila kosong saat pengembangan, dipakai database lokal di `.data/`. */
	DATABASE_URL: { schema: (value?: string) => value || undefined },
	/** Wajib di produksi. Teks acak untuk menandatangani cookie login. */
	BETTER_AUTH_SECRET: { schema: (value?: string) => value || undefined }
});
