<script lang="ts">
	import FilterSelect from '#lib/components/FilterSelect.svelte';
	import { athletesIn, type ArchiveOptions, type ArchiveQuery } from '#lib/archive.ts';
	import { monthYear } from '#lib/format.ts';

	interface Props {
		base: string;
		query: ArchiveQuery;
		options: ArchiveOptions;
	}
	let { base, query, options }: Props = $props();

	const years = $derived(options.years.length > 0 ? options.years : [query.year]);
	const months = Array.from({ length: 12 }, (_, i) => ({
		value: String(i + 1),
		label: monthYear(i + 1, 2000).split(' ')[0]
	}));
	const choices = (all: string, items: { id: string; name: string }[]) => [
		{ value: '', label: all },
		...items.map((item) => ({ value: item.id, label: item.name }))
	];
</script>

<form
	action={base}
	data-sveltekit-reset="false"
	class="mt-6 flex flex-wrap items-end gap-x-6 gap-y-3"
>
	<FilterSelect
		name="tahun"
		label="Tahun"
		value={String(query.year)}
		options={years.map((y) => ({ value: String(y), label: String(y) }))}
	/>
	<FilterSelect
		name="bulan"
		label="Bulan"
		value={query.month ? String(query.month) : ''}
		options={[{ value: '', label: 'Semua bulan' }, ...months]}
	/>
	<FilterSelect
		name="kelompok"
		label="Kelompok"
		value={query.teamId ?? ''}
		options={choices('Semua kelompok', options.teams)}
	/>
	<FilterSelect
		name="anak"
		label="Anak"
		value={query.athleteId ?? ''}
		options={choices('Semua anak', athletesIn(options, query.teamId))}
	/>
	<noscript>
		<button class="min-h-11 rounded-base border-2 border-pine px-4 font-semibold">Terapkan</button>
	</noscript>
</form>
