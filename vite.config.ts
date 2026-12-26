import adapter from '@sveltejs/adapter-vercel';
import tailwindcss from '@tailwindcss/vite';
import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vite';

export default defineConfig({
	// Database lokal dan hasil build berisi ribuan berkas yang membuat server pengembangan macet.
	server: { watch: { ignored: ['**/.data/**', '**/.vercel/**', '**/build/**'] } },
	plugins: [
		tailwindcss(),
		sveltekit({
			compilerOptions: {
				// Force runes mode for the project, except for libraries. Can be removed in svelte 6.
				runes: ({ filename }) =>
					filename.split(/[/\\]/).includes('node_modules') ? undefined : true
			},

			// Singapura, region Vercel terdekat dari Indonesia. Database sebaiknya di region yang sama.
			adapter: adapter({ regions: ['sin1'] })
		})
	]
});
