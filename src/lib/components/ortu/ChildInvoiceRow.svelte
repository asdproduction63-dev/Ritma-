<script lang="ts">
	import { invoiceStatusLabel, isLate, remaining } from '#lib/billing.ts';
	import { dueLabel, monthYear, rupiah, shortDate } from '#lib/format.ts';
	import type { ChildInvoice } from '#lib/parent.ts';

	let { invoice, today }: { invoice: ChildInvoice; today: string } = $props();
	const paidOff = $derived(invoice.status === 'lunas');
</script>

<li class="py-4">
	<div class="flex flex-wrap items-baseline justify-between gap-x-6">
		<p class="text-lg font-semibold">SPP {monthYear(invoice.periodMonth, invoice.periodYear)}</p>
		<p class="text-lg font-semibold tabular-nums">
			{paidOff ? rupiah(invoice.amount) : `Sisa ${rupiah(remaining(invoice))}`}
		</p>
	</div>
	<div class="flex flex-wrap items-baseline justify-between gap-x-6">
		{#if paidOff}
			<p>{invoiceStatusLabel.lunas}</p>
		{:else}
			<p class={isLate(invoice, today) ? 'font-semibold text-late' : ''}>
				{dueLabel(invoice.dueDate, today)}
			</p>
		{/if}
		{#if invoice.status === 'sebagian'}
			<p class="text-moss tabular-nums">dari {rupiah(invoice.amount)}</p>
		{/if}
	</div>
	{#if invoice.payments.length > 0}
		<ul class="mt-2 text-moss" aria-label="Pembayaran yang sudah dicatat">
			{#each invoice.payments as payment (payment.id)}
				<li class="tabular-nums">
					Dibayar {rupiah(payment.amount)} lewat {payment.method}, {shortDate(payment.paidAt, today)}
				</li>
			{/each}
		</ul>
	{/if}
</li>
