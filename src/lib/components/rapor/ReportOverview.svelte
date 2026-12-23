<script lang="ts">
	import FilterSelect from '#lib/components/FilterSelect.svelte';
	import LoadError from '#lib/components/LoadError.svelte';
	import {
		periodLabel,
		reportHref,
		reportPeriods,
		type ReportQuery,
		type ReportRow
	} from '#lib/report.ts';
	import ReportItem from './ReportItem.svelte';

	interface Props {
		data: {
			today: string;
			teams: { id: string; name: string }[];
			query: ReportQuery;
			rows: Promise<ReportRow[]>;
			justSaved: boolean;
			usesSampleData: boolean;
		};
		base: string;
		emptyText: string;
	}
	let { data, base, emptyText }: Props = $props();

	const query = $derived(data.query);
	const itemHref = (id: string) => reportHref(`${base}/${id}`, query, data.today);
	const month = $derived(periodLabel(query.period));
</script>

<svelte:head><title>Rapor anak | Ritma</title></svelte:head>

{#if data.justSaved}
	<p role="status" class="mb-6 rounded-base bg-mint px-4 py-3 font-semibold">Rapor tersimpan.</p>
{/if}
<h1 class="text-4xl sm:text-5xl">Rapor anak</h1>
<p class="mt-2 text-lg" aria-live="polite">{month}</p>
{#if data.usesSampleData}
	<p class="mt-1 text-moss">Halaman ini masih memakai data contoh.</p>
{/if}

<form
	action={base}
	data-sveltekit-reset="false"
	class="mt-6 flex flex-wrap items-end gap-x-6 gap-y-3"
>
	<FilterSelect
		name="bulan"
		label="Bulan"
		value={query.period}
		options={reportPeriods(data.today).map((p) => ({ value: p, label: periodLabel(p) }))}
	/>
	{#if data.teams.length > 1}
		<FilterSelect
			name="kelompok"
			label="Kelompok"
			value={query.teamId ?? ''}
			options={[
				{ value: '', label: 'Semua kelompok' },
				...data.teams.map((t) => ({ value: t.id, label: t.name }))
			]}
		/>
	{/if}
	<noscript>
		<button class="min-h-11 rounded-base border-2 border-pine px-4 font-semibold">Terapkan</button>
	</noscript>
</form>

<div class="mt-8">
	{#await data.rows}
		<p role="status" class="text-lg">Memuat rapor anak...</p>
		<div class="mt-6 h-64 rounded-base bg-mint" aria-hidden="true"></div>
	{:then rows}
		{@render list(
			rows,
			rows.filter((r) => !r.report),
			rows.filter((r) => r.report)
		)}
	{:catch}
		<LoadError
			title="Rapor gagal dimuat"
			retryHref={reportHref(base, query, data.today)}
			retryLabel="Muat ulang rapor"
		/>
	{/await}
</div>

{#snippet list(rows: ReportRow[], open: ReportRow[], done: ReportRow[])}
	{#if rows.length === 0}
		<p class="max-w-prose text-lg">
			{query.teamId ? `Belum ada anak aktif di kelompok ini pada ${month}.` : emptyText}
		</p>
	{:else}
		<div class="rounded-base bg-pine px-4 py-5 text-mint sm:max-w-md sm:px-6">
			<p class="text-lg">
				<strong class="text-4xl font-bold tabular-nums">{done.length}</strong> dari {rows.length} anak
				sudah punya rapor
			</p>
			<div class="mt-4 h-3 -skew-x-12 bg-moss" aria-hidden="true">
				<div class="h-full bg-mint" style:width="{(done.length / rows.length) * 100}%"></div>
			</div>
		</div>
		{#if open.length > 0}
			<section aria-labelledby="belum" class="mt-10">
				<h2 id="belum" class="text-2xl">Belum diisi ({open.length})</h2>
				<ul class="mt-3 divide-y divide-line border-y border-line">
					{#each open as row (row.athleteId)}<ReportItem {row} href={itemHref(row.athleteId)} />{/each}
				</ul>
			</section>
		{/if}
		{#if done.length > 0}
			<section aria-labelledby="sudah" class="mt-10">
				<h2 id="sudah" class="text-2xl">Sudah diisi ({done.length})</h2>
				<ul class="mt-3 divide-y divide-line border-y border-line">
					{#each done as row (row.athleteId)}<ReportItem {row} href={itemHref(row.athleteId)} />{/each}
				</ul>
			</section>
		{/if}
	{/if}
{/snippet}
