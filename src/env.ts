import { defineEnvVars } from '@sveltejs/kit/env';

export const variables = defineEnvVars({
	/** Wajib di produksi. Bila kosong saat pengembangan, dipakai database lokal di `.data/`. */
	DATABASE_URL: { schema: (value?: string) => value || undefined }
});
