<script lang="ts">
	import { page } from '$app/state';

	// Galat tak terduga membawa pesan bawaan berbahasa Inggris, jadi hanya pesan 4xx yang ditampilkan.
	const known = $derived(page.status >= 400 && page.status < 500 && page.status !== 404);
	const message = $derived(
		page.error && page.error.message !== 'Not Found' && (known || page.status === 404)
			? page.error.message
			: page.status === 404
				? 'Halaman ini tidak ditemukan.'
				: 'Terjadi gangguan di aplikasi. Coba muat ulang beberapa saat lagi.'
	);
</script>

<svelte:head>
	<title>Tidak bisa dibuka | Ritma</title>
</svelte:head>

<main class="mx-auto max-w-6xl px-4 py-12 sm:px-8">
	<h1 class="text-4xl">Tidak bisa dibuka</h1>
	<p class="mt-3 text-lg">{message}</p>
	<a
		href="/"
		data-sveltekit-reload
		class="mt-6 inline-flex min-h-11 items-center rounded-base bg-pine px-5 font-semibold text-mint hover:bg-moss active:bg-pine"
	>
		Buka ringkasan klub
	</a>
</main>
