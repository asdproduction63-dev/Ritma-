<script lang="ts">
	import type { UnpaidInvoice } from '#lib/dashboard.ts';
	import { dueLabel, monthYear, rupiah } from '#lib/format.ts';

	let { invoices, today }: { invoices: UnpaidInvoice[]; today: string } = $props();
	const VISIBLE = 5;
	const remaining = (i: UnpaidInvoice) => i.amount - i.paidAmount;
	const total = $derived(invoices.reduce((sum, i) => sum + remaining(i), 0));
	let showAll = $state(false);
	const shown = $derived(showAll ? invoices : invoices.slice(0, VISIBLE));
</script>

<section aria-labelledby="tagihan">
	<h2 id="tagihan" class="text-2xl">Tagihan belum lunas</h2>
	{#if invoices.length === 0}
		<p class="mt-3">Tidak ada tagihan SPP yang menunggu pembayaran.</p>
	{:else}
		<p class="mt-2 text-lg">
			{invoices.length} tagihan, sisa <strong>{rupiah(total)}</strong>
		</p>
		<ul id="daftar-tagihan" class="mt-4 divide-y divide-line border-y border-line">
			{#each shown as i (i.id)}
				<li class="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 py-3">
					<div>
						<a
							href="/tagihan/{i.id}"
							class="inline-flex min-h-11 items-center font-semibold underline underline-offset-4 hover:decoration-4 active:decoration-2"
						>
							{i.athleteName}
						</a>
						<p class="text-moss">{i.teamName ? `${i.teamName}, ` : ''}SPP {monthYear(i.periodMonth, i.periodYear)}</p>
					</div>
					<div class="sm:text-right">
						<p class="font-semibold tabular-nums">{rupiah(remaining(i))}</p>
						<p class={i.dueDate < today ? 'font-semibold text-late' : 'text-moss'}>
							{dueLabel(i.dueDate, today)}
						</p>
						{#if i.paidAmount > 0}
							<p class="text-moss">Sudah dibayar {rupiah(i.paidAmount)}</p>
						{/if}
					</div>
				</li>
			{/each}
		</ul>
		{#if invoices.length > VISIBLE}
			<button
				type="button"
				class="mt-4 min-h-11 rounded-base border-2 border-pine px-4 font-semibold hover:bg-mint active:bg-line"
				aria-expanded={showAll}
				aria-controls="daftar-tagihan"
				onclick={() => (showAll = !showAll)}
			>
				{showAll ? 'Ringkas daftar' : `Tampilkan ${invoices.length - VISIBLE} tagihan lainnya`}
			</button>
		{/if}
	{/if}
</section>
