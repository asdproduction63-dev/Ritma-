<script lang="ts">
	import type { BillingTotals } from '#lib/billing.ts';
	import { rupiah } from '#lib/format.ts';

	let { totals, scope, lateHref }: { totals: BillingTotals; scope: string; lateHref: string } =
		$props();
	const percent = $derived(
		totals.billed === 0 ? 0 : Math.floor((totals.paid / totals.billed) * 100)
	);
</script>

<section aria-labelledby="total" class="rounded-base bg-pine p-5 text-mint sm:p-8">
	<h2 id="total" class="text-2xl">Sisa belum dibayar</h2>
	<p>{scope}</p>
	<p class="mt-2 text-[clamp(1.75rem,9vw,2.25rem)] font-bold tracking-tight sm:text-6xl">
		{rupiah(totals.billed - totals.paid)}
	</p>
	<div class="mt-5 ml-1 h-3 -skew-x-[14deg] bg-moss" aria-hidden="true">
		<div class="h-full bg-mint" style:width="{percent}%"></div>
	</div>
	<p class="mt-2">Terkumpul {rupiah(totals.paid)} dari {rupiah(totals.billed)} ({percent}%)</p>
	{#if totals.lateCount > 0}
		<a
			href={lateHref}
			class="mt-4 inline-flex min-h-11 items-center rounded-base bg-ball px-4 py-2 font-semibold text-pine underline underline-offset-4 hover:decoration-4 active:bg-mint"
		>
			{totals.lateCount} tagihan terlambat, {rupiah(totals.lateAmount)}
		</a>
	{/if}
</section>
