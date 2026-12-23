<script lang="ts">
	import FilterSelect from '#lib/components/FilterSelect.svelte';
	import EmptyState from '#lib/components/anggota/EmptyState.svelte';
	import ListHeader from '#lib/components/anggota/ListHeader.svelte';
	import MemberRow from '#lib/components/anggota/MemberRow.svelte';
	import { ageInYears } from '#lib/format.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	let search = $state('');
	const shown = $derived(
		data.athletes.filter((a) =>
			a.name.toLocaleLowerCase('id').includes(search.trim().toLocaleLowerCase('id'))
		)
	);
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
	<form
		action="/anak"
		data-sveltekit-reset="false"
		class="mt-6 flex flex-wrap items-end gap-x-6 gap-y-3"
	>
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
		<FilterSelect
			name="status"
			label="Status"
			value={data.status}
			options={[
				{ value: 'aktif', label: 'Aktif' },
				{ value: 'nonaktif', label: 'Nonaktif' },
				{ value: 'semua', label: 'Semua' }
			]}
		/>
		<div class="flex w-full items-center gap-3 sm:block sm:w-64">
			<label for="cari" class="w-20 shrink-0 font-semibold sm:block sm:w-auto">Cari nama</label>
			<!-- Tanpa atribut name, supaya nama anak tidak masuk ke alamat halaman. -->
			<input
				id="cari"
				type="search"
				autocomplete="off"
				bind:value={search}
				onkeydown={(e) => e.key === 'Enter' && e.preventDefault()}
				class="min-h-11 w-full min-w-0 flex-1 rounded-base border-2 border-pine bg-white px-3 sm:mt-1"
			/>
		</div>
		<noscript>
			<button class="min-h-11 rounded-base border-2 border-pine px-4 font-semibold">Terapkan</button>
		</noscript>
	</form>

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
