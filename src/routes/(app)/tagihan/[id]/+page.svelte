<script lang="ts">
	import { page } from '$app/state';
	import { archiveBackHref } from '#lib/archive.ts';
	import PaymentForm from '#lib/components/tagihan/PaymentForm.svelte';
	import { invoiceStatusLabel, isLate, remaining } from '#lib/billing.ts';
	import { dueLabel, longDate, monthYear, rupiah } from '#lib/format.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	let message: HTMLElement;

	const invoice = $derived(data.invoice);
	const paidOff = $derived(invoice.status === 'lunas');
	const late = $derived(isLate(invoice, data.today));
	const period = $derived(monthYear(invoice.periodMonth, invoice.periodYear));
	const rejected = $derived(form?.errors ? { values: form.values, errors: form.errors } : null);
</script>

<svelte:head>
	<title>Tagihan {invoice.athleteName}, {period} | Ritma</title>
</svelte:head>

<a
	href="/tagihan"
	class="-ml-2 inline-flex min-h-11 items-center px-2 font-semibold underline underline-offset-4 hover:bg-mint active:bg-line"
>
	Kembali ke tagihan
</a>
<h1 class="mt-2 text-4xl sm:text-5xl">{invoice.athleteName}</h1>
<p class="mt-2 text-lg">
	SPP {period}{invoice.teamName ? `, ${invoice.teamName}` : ''}
</p>
{#if data.usesSampleData}
	<p class="mt-1 text-moss">Halaman ini masih memakai data contoh.</p>
{/if}

<div role="status" tabindex="-1" bind:this={message} class="scroll-mt-6">
	{#if form?.recorded}
		<p class="mt-6 rounded-base bg-mint px-4 py-3 font-semibold">
			Pembayaran {rupiah(form.recorded)} sudah dicatat.
		</p>
	{/if}
</div>

<section aria-labelledby="sisa" class="mt-6 max-w-2xl rounded-base bg-pine p-5 text-mint sm:p-8">
	<h2 id="sisa" class="text-2xl">{paidOff ? 'Lunas' : 'Sisa tagihan'}</h2>
	<p class="mt-1 text-4xl font-bold tracking-tight sm:text-5xl">
		{rupiah(paidOff ? invoice.amount : remaining(invoice))}
	</p>
	{#if !paidOff}
		<p class="mt-3">
			{invoiceStatusLabel[invoice.status]}, sudah masuk {rupiah(invoice.paidAmount)} dari {rupiah(
				invoice.amount
			)}
		</p>
		<p class={late ? 'mt-3 inline-block rounded-base bg-ball px-3 py-1 font-semibold text-pine' : ''}>
			{dueLabel(invoice.dueDate, data.today)}
		</p>
	{/if}
</section>

{#if !paidOff}
	<h2 class="mt-10 text-2xl">Catat pembayaran</h2>
	{#key invoice.paidAmount}
		<PaymentForm remaining={remaining(invoice)} today={data.today} {rejected} onsaved={() => message.focus()} />
	{/key}
{/if}

<section aria-labelledby="pembayaran" class="mt-10 max-w-2xl">
	<h2 id="pembayaran" class="text-2xl">Riwayat pembayaran</h2>
	{#if data.payments.length === 0}
		<p class="mt-2">Belum ada pembayaran yang dicatat untuk tagihan ini.</p>
	{:else}
		<ul class="mt-3 divide-y divide-line border-y border-line">
			{#each data.payments as payment (payment.id)}
				<li class="py-3 wrap-anywhere">
					<div class="flex flex-wrap justify-between gap-x-6">
						<p class="font-semibold">{longDate(payment.paidAt)}</p>
						<p class="font-semibold tabular-nums">{rupiah(payment.amount)}</p>
					</div>
					<p class="text-moss">
						<span class="capitalize">{payment.method}</span>{payment.recordedBy
							? `, dicatat oleh ${payment.recordedBy}`
							: ', nama pencatat tidak tersedia'}
					</p>
					{#if payment.note}<p>{payment.note}</p>{/if}
				</li>
			{/each}
		</ul>
	{/if}
</section>

<section aria-labelledby="rincian" class="mt-10 max-w-2xl">
	<h2 id="rincian" class="text-2xl">Rincian tagihan</h2>
	<dl class="mt-3 grid gap-x-8 gap-y-3 wrap-anywhere sm:grid-cols-2">
		<div>
			<dt class="text-moss">Nominal</dt>
			<dd class="font-semibold tabular-nums">{rupiah(invoice.amount)}</dd>
		</div>
		<div>
			<dt class="text-moss">Jatuh tempo</dt>
			<dd class="font-semibold">{longDate(invoice.dueDate)}</dd>
		</div>
		{#if invoice.note}
			<div class="sm:col-span-2"><dt class="text-moss">Catatan</dt><dd>{invoice.note}</dd></div>
		{/if}
	</dl>
	<a
		href={archiveBackHref('/riwayat/tagihan', page.url.searchParams, invoice.periodYear)}
		class="mt-4 -ml-2 inline-flex min-h-11 items-center px-2 font-semibold underline underline-offset-4 hover:bg-mint active:bg-line"
	>
		Buka riwayat tagihan
	</a>
</section>
