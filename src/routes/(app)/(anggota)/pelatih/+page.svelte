<script lang="ts">
	import { page } from '$app/state';
	import EmptyState from '#lib/components/anggota/EmptyState.svelte';
	import ListFilter from '#lib/components/anggota/ListFilter.svelte';
	import ListHeader from '#lib/components/anggota/ListHeader.svelte';
	import MemberRow from '#lib/components/anggota/MemberRow.svelte';
	import { matchesName, readStatus } from '#lib/search.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	let search = $state('');
	const status = $derived(readStatus(page.url.searchParams.get('status')));
	const shown = $derived(
		data.coaches
			.filter((x) => status === 'semua' || x.isActive === (status === 'aktif'))
			.filter((x) => matchesName(x.name, search))
			.toSorted((a, b) => Number(b.isActive) - Number(a.isActive))
	);
</script>

<svelte:head><title>Pelatih | Ritma</title></svelte:head>

<ListHeader title="Pelatih" href="/pelatih/baru" action="Tambah pelatih" />

{#if data.coaches.length === 0}
	<div class="mt-8">
		<EmptyState
			text="Belum ada pelatih. Tambahkan dulu supaya bisa dipilih sebagai pembina kelompok dan pengisi jadwal."
			href="/pelatih/baru"
			action="Tambah pelatih pertama"
		/>
	</div>
{:else}
	<ListFilter action="/pelatih" {status} bind:search />

	<p class="mt-8" aria-live="polite">{shown.length} pelatih</p>
	{#if shown.length === 0}
		<p class="mt-3 max-w-prose text-lg">
			{search.trim() ? 'Tidak ada pelatih dengan nama itu di pilihan ini.' : 'Tidak ada pelatih di pilihan ini.'}
		</p>
	{:else}
		<ul class="mt-2 divide-y divide-line border-y border-line">
			{#each shown as coach (coach.id)}
				<MemberRow
					href="/pelatih/{coach.id}"
					name={coach.name}
					detail={[coach.specialty, coach.phone].filter(Boolean).join(', ') || 'Kontak belum diisi'}
					side={coach.teamNames.join(', ') || 'Belum membina kelompok'}
					inactive={!coach.isActive}
				/>
			{/each}
		</ul>
	{/if}
{/if}
