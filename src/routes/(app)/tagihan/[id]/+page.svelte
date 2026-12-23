<script lang="ts">
	import PaymentForm from '#lib/components/tagihan/PaymentForm.svelte';
	import { invoiceStatusLabel, isLate, remaining } from '#lib/billing.ts';
	import { dueLabel, monthYear, rupiah } from '#lib/format.ts';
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
