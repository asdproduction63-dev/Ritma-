<script lang="ts">
	import { invoiceStatusLabel, isLate, remaining, type Invoice } from '#lib/billing.ts';
	import { dueLabel, monthYear, rupiah } from '#lib/format.ts';

	let { invoice, today }: { invoice: Invoice; today: string } = $props();
	const paidOff = $derived(invoice.status === 'lunas');
	const late = $derived(isLate(invoice, today));
</script>

<li class="grid grid-cols-[1fr_auto] gap-x-6 gap-y-2 py-4 lg:grid-cols-[1fr_11rem_10rem_10rem] lg:items-center">
	<div class="col-span-2 min-w-0 sm:col-span-1">
		<p class="text-lg font-semibold">{invoice.athleteName}</p>
		<p class="text-moss">
			{invoice.teamName ? `${invoice.teamName}, ` : ''}SPP {monthYear(
				invoice.periodMonth,
				invoice.periodYear
			)}
		</p>
	</div>
	<div class="sm:text-right lg:text-left">
		<p class="font-semibold">{invoiceStatusLabel[invoice.status]}</p>
		{#if !paidOff}
			<p class={late ? 'font-semibold text-late' : 'text-moss'}>
				{dueLabel(invoice.dueDate, today)}
			</p>
		{/if}
	</div>
	<div class="text-right tabular-nums sm:col-start-2 lg:col-start-3">
		<p class="text-lg font-semibold">{rupiah(paidOff ? invoice.amount : remaining(invoice))}</p>
		{#if invoice.status === 'sebagian'}
			<p class="text-moss">sisa dari {rupiah(invoice.amount)}</p>
		{/if}
	</div>
	<a
		href="/tagihan/{invoice.id}"
		aria-label="{paidOff ? 'Lihat tagihan' : 'Catat pembayaran'} {invoice.athleteName}, {monthYear(
			invoice.periodMonth,
			invoice.periodYear
		)}"
		class="col-span-2 inline-flex min-h-11 items-center justify-self-start font-semibold underline underline-offset-4 hover:decoration-4 active:decoration-2 sm:col-span-1 sm:col-start-1 sm:row-start-2 lg:col-start-4 lg:row-start-1 lg:justify-self-end"
	>
		{paidOff ? 'Lihat tagihan' : 'Catat pembayaran'}
	</a>
</li>
