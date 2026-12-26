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
		data.teams
			.filter((x) => status === 'semua' || x.isActive === (status === 'aktif'))
			.filter((x) => matchesName(x.name, search))
			.toSorted((a, b) => Number(b.isActive) - Number(a.isActive))
	);
</script>

<svelte:head><title>Kelompok | Ritma</title></svelte:head>

<ListHeader title="Kelompok" href="/kelompok/baru" action="Buat kelompok" />

{#if data.teams.length === 0}
	<div class="mt-8">
		<EmptyState
			text="Belum ada kelompok. Jadwal latihan dibuat per kelompok, misalnya U-10 Futsal."
			href="/kelompok/baru"
			action="Buat kelompok pertama"
		/>
	</div>
{:else}
	<ListFilter action="/kelompok" {status} bind:search />

	<p class="mt-8" aria-live="polite">{shown.length} kelompok</p>
	{#if shown.length === 0}
		<p class="mt-3 max-w-prose text-lg">
			{search.trim() ? 'Tidak ada kelompok dengan nama itu di pilihan ini.' : 'Tidak ada kelompok di pilihan ini.'}
		</p>
	{:else}
		<ul class="mt-2 divide-y divide-line border-y border-line">
			{#each shown as team (team.id)}
				<MemberRow
					href="/kelompok/{team.id}"
					name={team.name}
					detail={[team.ageGroup, team.coachName ?? 'Pelatih belum ditentukan']
						.filter(Boolean)
						.join(', ')}
					side="{team.athleteCount} anak"
					inactive={!team.isActive}
				/>
			{/each}
		</ul>
	{/if}
{/if}
