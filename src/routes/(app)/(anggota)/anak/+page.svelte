<script lang="ts">
	import FilterSelect from '#lib/components/FilterSelect.svelte';
	import EmptyState from '#lib/components/anggota/EmptyState.svelte';
	import ListFilter from '#lib/components/anggota/ListFilter.svelte';
	import ListHeader from '#lib/components/anggota/ListHeader.svelte';
	import MemberRow from '#lib/components/anggota/MemberRow.svelte';
	import { ageInYears } from '#lib/format.ts';
	import { matchesName } from '#lib/search.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	let search = $state('');
	const shown = $derived(data.athletes.filter((a) => matchesName(a.name, search)));
</script>

<svelte:head><title>Anak | Ritma</title></svelte:head>

<ListHeader title="Anak" href="/anak/baru" action="Tambah anak" />

{#if data.total === 0}
	<div class="mt-8">
		<EmptyState
			text="Belum ada data anak. Setelah ditambahkan, anak muncul di absensi dan bisa ditagih SPP."
			href="/anak/baru"
			action="Tambah anak pertama"
		/>
	</div>
{:else}
	<ListFilter action="/anak" status={data.status} bind:search>
		<FilterSelect
			name="kelompok"
			label="Kelompok"
			value={data.team}
			options={[
				{ value: '', label: 'Semua kelompok' },
				...data.teams.map((t) => ({ value: t.id, label: t.name })),
				{ value: 'tanpa', label: 'Belum ada kelompok' }
			]}
		/>
	</ListFilter>

	<p class="mt-8" aria-live="polite">{shown.length} anak</p>
	{#if shown.length === 0}
		<p class="mt-3 max-w-prose text-lg">
			{search.trim() ? 'Tidak ada anak dengan nama itu di pilihan ini.' : 'Tidak ada anak di pilihan ini.'}
		</p>
	{:else}
		<ul class="mt-2 divide-y divide-line border-y border-line">
			{#each shown as athlete (athlete.id)}
				<MemberRow
					href="/anak/{athlete.id}"
					name={athlete.name}
					detail={[
						`${ageInYears(athlete.birthDate, data.today)} tahun`,
						athlete.teamName ?? 'belum ada kelompok',
						athlete.currentLevel ?? 'belum ada level'
					].join(', ')}
					side={athlete.guardian
						? [athlete.guardian.name, athlete.guardian.phone].filter(Boolean).join(', ')
						: 'Wali belum diisi'}
					inactive={athlete.status === 'nonaktif'}
				/>
			{/each}
		</ul>
	{/if}
{/if}
