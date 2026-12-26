<script lang="ts">
	import { archiveHref, byMonth, paidPercent, type ArchivedInvoice } from '#lib/archive.ts';
	import { invoiceStatusLabel, isLate, periodKey, remaining } from '#lib/billing.ts';
	import ArchivePage from '#lib/components/riwayat/ArchivePage.svelte';
	import MonthGroup from '#lib/components/riwayat/MonthGroup.svelte';
	import PaidTotal from '#lib/components/riwayat/PaidTotal.svelte';
	import { rupiah, shortDate } from '#lib/format.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const summary = (invoices: ArchivedInvoice[]) => {
		const { billed, paid } = paidPercent(invoices, data.today);
		return `${invoices.length} tagihan, dibayar ${rupiah(paid)} dari ${rupiah(billed)}`;
	};
</script>

<ArchivePage
	title="Riwayat tagihan"
	base="/riwayat/tagihan"
	{...data}
	emptyText="Belum ada tagihan yang tersimpan untuk pilihan ini."
	start={{
		text: 'Tagihan dan pembayarannya tersimpan di sini per bulan. Klub ini belum punya tagihan.',
		href: '/tagihan/buat',
		label: 'Buat tagihan pertama'
	}}
>
	{#snippet children(invoices)}
		<PaidTotal {invoices} today={data.today} />
		<h2 class="mt-10 text-2xl">Tiap bulan</h2>
		<ul class="mt-3 divide-y divide-line border-y border-line">
			{#each byMonth(invoices, periodKey) as group, i (group.month)}
				<MonthGroup label={group.label} detail={summary(group.items)} open={i === 0}>
					{#each group.items as invoice (invoice.id)}
						<li class="flex flex-wrap items-start justify-between gap-x-6 gap-y-1 py-3">
							<div class="min-w-0 wrap-anywhere">
								<a
									href={archiveHref(`/tagihan/${invoice.id}`, data.query)}
									class="inline-flex min-h-11 items-center font-semibold underline underline-offset-4 hover:decoration-4 active:decoration-2"
								>
									{invoice.athleteName}
								</a>
								{#if invoice.teamName}<p class="text-moss">{invoice.teamName}</p>{/if}
								{#each invoice.payments as payment (payment.id)}
									<p class="tabular-nums">
										{shortDate(payment.paidAt, data.today)}, dibayar {rupiah(payment.amount)}, {payment.method}
									</p>
								{/each}
							</div>
							<div class="pt-2.5 tabular-nums sm:text-right">
								<p class="font-semibold">{rupiah(invoice.amount)}</p>
								<p class={isLate(invoice, data.today) ? 'font-semibold text-late' : 'text-moss'}>
									{invoiceStatusLabel[invoice.status]}{invoice.status === 'sebagian'
										? `, sisa ${rupiah(remaining(invoice))}`
										: ''}{isLate(invoice, data.today) ? ', terlambat' : ''}
								</p>
							</div>
						</li>
					{/each}
				</MonthGroup>
			{/each}
		</ul>
	{/snippet}
</ArchivePage>
