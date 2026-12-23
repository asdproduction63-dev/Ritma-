<script lang="ts">
	import { isLate, remaining } from '#lib/billing.ts';
	import ChildInvoiceRow from '#lib/components/ortu/ChildInvoiceRow.svelte';
	import { rupiah } from '#lib/format.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const open = $derived(
		data.invoices
			.filter((i) => i.status !== 'lunas')
			.sort((a, b) => a.dueDate.localeCompare(b.dueDate))
	);
	const paid = $derived(data.invoices.filter((i) => i.status === 'lunas'));
	const due = $derived(open.reduce((sum, i) => sum + remaining(i), 0));
	const lateCount = $derived(open.filter((i) => isLate(i, data.today)).length);
</script>

<svelte:head><title>Tagihan {data.name} | Ritma</title></svelte:head>

<h1 class="text-3xl wrap-anywhere sm:text-5xl">Tagihan {data.name}</h1>
{#if data.usesSampleData}
	<p class="mt-1 text-moss">Halaman ini masih memakai data contoh.</p>
{/if}

<div class="mt-8 max-w-2xl">
	{#if data.invoices.length === 0}
		<p class="text-lg">Belum ada tagihan SPP. Tagihan tampil di sini setelah pengurus klub membuatnya.</p>
	{:else}
		<div class="rounded-base bg-pine px-4 py-5 text-mint sm:px-6">
			{#if open.length > 0}
				<p class="font-semibold">Yang masih harus dibayar</p>
				<p class="mt-1 text-4xl font-bold tabular-nums">{rupiah(due)}</p>
				<p class="mt-2">
					{open.length} tagihan belum lunas{lateCount > 0
						? `, ${lateCount} sudah lewat jatuh tempo`
						: ''}.
				</p>
				<p class="mt-2">Bayar langsung ke pengurus klub. Pengurus yang mencatat pembayarannya di sini.</p>
			{:else}
				<p class="text-2xl font-bold">Semua tagihan sudah lunas</p>
			{/if}
		</div>

		{#if open.length > 0}
			<h2 class="mt-10 text-2xl">Belum lunas</h2>
			<ul class="mt-3 divide-y divide-line border-y border-line">
				{#each open as invoice (invoice.id)}<ChildInvoiceRow {invoice} today={data.today} />{/each}
			</ul>
		{/if}
		{#if paid.length > 0}
			<h2 class="mt-10 text-2xl">Sudah lunas</h2>
			<ul class="mt-3 divide-y divide-line border-y border-line">
				{#each paid as invoice (invoice.id)}<ChildInvoiceRow {invoice} today={data.today} />{/each}
			</ul>
		{/if}
	{/if}
</div>
