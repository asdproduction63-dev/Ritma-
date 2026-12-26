<script lang="ts">
	import { paidPercent, type ArchivedInvoice } from '#lib/archive.ts';
	import { rupiah } from '#lib/format.ts';

	let { invoices, today }: { invoices: ArchivedInvoice[]; today: string } = $props();
	const total = $derived(paidPercent(invoices, today));
</script>

<div class="rounded-base bg-pine px-4 py-5 text-mint sm:max-w-md sm:px-6">
	<p class="text-lg">
		<strong class="block text-4xl font-bold tabular-nums">{rupiah(total.paid)}</strong>
		sudah dibayar dari {rupiah(total.billed)}
	</p>
	<div class="mt-4 h-3 -skew-x-12 bg-moss" aria-hidden="true">
		<div class="h-full bg-mint" style:width="{total.percent}%"></div>
	</div>
</div>
