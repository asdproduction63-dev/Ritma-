<script lang="ts">
	import SessionForm from '#lib/components/jadwal/SessionForm.svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
</script>

<svelte:head>
	<title>Buat jadwal | Ritma</title>
</svelte:head>

<h1 class="text-4xl sm:text-5xl">Buat jadwal</h1>
<p class="mt-2 mb-8 text-lg">Isi satu sesi latihan untuk satu kelompok.</p>

<SessionForm
	initial={form?.values ?? data.initial}
	serverErrors={form?.errors}
	teams={data.teams}
	coaches={data.coaches}
	cancelHref={data.cancelHref}
/>
