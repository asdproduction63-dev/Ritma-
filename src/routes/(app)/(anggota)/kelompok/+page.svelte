<script lang="ts">
	import EmptyState from '#lib/components/anggota/EmptyState.svelte';
	import ListHeader from '#lib/components/anggota/ListHeader.svelte';
	import MemberRow from '#lib/components/anggota/MemberRow.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const teams = $derived(data.teams.toSorted((a, b) => Number(b.isActive) - Number(a.isActive)));
</script>

<svelte:head><title>Kelompok | Ritma</title></svelte:head>

<ListHeader title="Kelompok" href="/kelompok/baru" action="Buat kelompok" />

<div class="mt-8">
	{#if teams.length === 0}
		<EmptyState
			text="Belum ada kelompok. Jadwal latihan dibuat per kelompok, misalnya U-10 Futsal."
			href="/kelompok/baru"
			action="Buat kelompok pertama"
		/>
	{:else}
		<ul class="divide-y divide-line border-y border-line">
			{#each teams as team (team.id)}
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
</div>
