<script lang="ts">
	import FilterSelect from '#lib/components/FilterSelect.svelte';
	import LoadError from '#lib/components/LoadError.svelte';
	import BillingTotals from '#lib/components/tagihan/BillingTotals.svelte';
	import InvoiceRow from '#lib/components/tagihan/InvoiceRow.svelte';
	import { billingHref, billingViews } from '#lib/billing.ts';
	import { monthYear } from '#lib/format.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const query = $derived(data.query);
	const periodLabel = (period: string) => {
		const [year, month] = period.split('-').map(Number);
		return monthYear(month, year);
	};
	const team = $derived(data.teams.find((t) => t.id === query.teamId));
	const scope = $derived(
		`${query.month ? periodLabel(query.month) : 'Semua bulan'}, ${team?.name ?? 'semua kelompok'}`
	);
	const createHref = $derived(
		billingHref({ ...query, view: 'belum' }).replace('/tagihan', '/tagihan/buat')
	);
	const isFiltered = $derived(query.month !== null || query.teamId !== null);
	const listTitle = $derived(
		{
			belum: 'Belum lunas',
			terlambat: 'Terlambat',
			sebagian: 'Bayar sebagian',
			lunas: 'Sudah lunas',
			semua: 'Semua tagihan'
		}[query.view]
	);
	const emptyText = $derived(
		{
			belum: 'Semua tagihan di sini sudah lunas.',
			terlambat: 'Tidak ada tagihan yang terlambat di sini.',
			sebagian: 'Tidak ada tagihan yang baru dibayar sebagian di sini.',
			lunas: 'Belum ada tagihan yang lunas di sini.',
			semua: ''
		}[query.view]
	);
</script>

<svelte:head>
	<title>Tagihan SPP | Ritma</title>
</svelte:head>

{#if data.createdCount > 0}
	<p role="status" class="mb-6 rounded-base bg-mint px-4 py-3 font-semibold">
		{data.createdCount} tagihan baru sudah dibuat.
	</p>
{/if}
<div class="flex flex-wrap items-center justify-between gap-4">
	<h1 class="text-4xl sm:text-5xl">Tagihan SPP</h1>
	<a
		href={createHref}
		class="inline-flex min-h-11 items-center rounded-base bg-pine px-5 font-semibold text-mint hover:bg-moss active:bg-pine"
	>
		Buat tagihan bulanan
	</a>
</div>
{#if data.usesSampleData}
	<p class="mt-1 text-moss">Halaman ini masih memakai data contoh.</p>
{/if}

<form
	action="/tagihan"
	data-sveltekit-reset="false"
	class="mt-6 flex flex-wrap items-end gap-x-6 gap-y-3"
>
	<FilterSelect
		name="status"
		label="Status"
		value={query.view}
		options={billingViews.map((v) => ({ value: v.id, label: v.label }))}
	/>
	<FilterSelect
		name="bulan"
		label="Bulan"
		value={query.month ?? ''}
		options={[
			{ value: '', label: 'Semua bulan' },
			...data.periods.map((p) => ({ value: p, label: periodLabel(p) }))
		]}
	/>
	<FilterSelect
		name="kelompok"
		label="Kelompok"
		value={query.teamId ?? ''}
		options={[
			{ value: '', label: 'Semua kelompok' },
			...data.teams.map((t) => ({ value: t.id, label: t.name }))
		]}
	/>
	<noscript>
		<button class="min-h-11 rounded-base border-2 border-pine px-4 font-semibold">Terapkan</button>
	</noscript>
</form>

<div class="mt-8">
	{#await data.billing}
		<p role="status" class="text-lg">Memuat tagihan...</p>
		<div class="mt-6 h-64 rounded-base bg-mint" aria-hidden="true"></div>
	{:then { invoices, totals }}
		{#if totals.billed === 0}
			<p class="max-w-prose text-lg">
				{isFiltered
					? 'Tidak ada tagihan untuk bulan dan kelompok ini.'
					: 'Belum ada tagihan SPP di klub ini. Buat sekali untuk satu kelompok atau semua anak, lalu catat pembayarannya di sini.'}
			</p>
			<a
				href={createHref}
				class="mt-4 inline-flex min-h-11 items-center rounded-base border-2 border-pine px-4 font-semibold hover:bg-mint active:bg-line"
			>
				{isFiltered ? 'Buat tagihan untuk pilihan ini' : 'Buat tagihan pertama'}
			</a>
		{:else}
			<BillingTotals {totals} {scope} lateHref={billingHref({ ...query, view: 'terlambat' })} />
			<h2 class="mt-10 text-2xl">{listTitle}</h2>
			{#if invoices.length === 0}
				<p class="mt-3 max-w-prose text-lg">
					{emptyText}
				</p>
			{:else}
				<p class="mt-1">{invoices.length} tagihan</p>
				<ul class="mt-4 divide-y divide-line border-y border-line">
					{#each invoices as invoice (invoice.id)}
						<InvoiceRow {invoice} today={data.today} />
					{/each}
				</ul>
			{/if}
		{/if}
		{#if isFiltered}
			<a
				href={billingHref({ ...query, month: null, teamId: null })}
				class="mt-4 -ml-2 inline-flex min-h-11 items-center px-2 font-semibold underline underline-offset-4 hover:bg-mint active:bg-line"
			>
				Tampilkan semua bulan dan kelompok
			</a>
		{/if}
	{:catch}
		<LoadError
			title="Tagihan gagal dimuat"
			retryHref={billingHref(query)}
			retryLabel="Muat ulang tagihan"
		/>
	{/await}
</div>

<a
	href="/riwayat/tagihan"
	class="mt-8 -ml-2 inline-flex min-h-11 items-center px-2 font-semibold underline underline-offset-4 hover:bg-mint active:bg-line"
>
	Lihat riwayat tagihan per tahun
</a>
