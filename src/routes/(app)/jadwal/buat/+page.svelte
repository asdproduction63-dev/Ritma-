<script lang="ts">
	import EmptyState from '#lib/components/anggota/EmptyState.svelte';
	import SessionForm from '#lib/components/jadwal/SessionForm.svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
</script>

<svelte:head>
	<title>Buat jadwal | Ritma</title>
</svelte:head>

<h1 class="text-4xl sm:text-5xl">Buat jadwal</h1>
<p class="mt-2 mb-8 text-lg">Isi satu sesi latihan untuk satu kelompok.</p>

{#if data.teams.length === 0}
	<EmptyState
		text="Jadwal dibuat untuk satu kelompok, dan klub ini belum punya kelompok aktif."
		href="/kelompok/baru"
		action="Buat kelompok"
	/>
{:else}
	<SessionForm
		initial={form?.values ?? data.initial}
		serverErrors={form?.errors}
		teams={data.teams}
		coaches={data.coaches}
		cancelHref={data.cancelHref}
	/>
{/if}
