<script lang="ts">
	import EmptyState from '#lib/components/anggota/EmptyState.svelte';
	import ListHeader from '#lib/components/anggota/ListHeader.svelte';
	import MemberRow from '#lib/components/anggota/MemberRow.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const coaches = $derived(data.coaches.toSorted((a, b) => Number(b.isActive) - Number(a.isActive)));
</script>

<svelte:head><title>Pelatih | Ritma</title></svelte:head>

<ListHeader title="Pelatih" href="/pelatih/baru" action="Tambah pelatih" />

<div class="mt-8">
	{#if coaches.length === 0}
		<EmptyState
			text="Belum ada pelatih. Tambahkan dulu supaya bisa dipilih sebagai pembina kelompok dan pengisi jadwal."
			href="/pelatih/baru"
			action="Tambah pelatih pertama"
		/>
	{:else}
		<ul class="divide-y divide-line border-y border-line">
			{#each coaches as coach (coach.id)}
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
</div>
