<script lang="ts">
	import { rupiah, sessionDay } from '#lib/format.ts';
	import { ATTENDANCE_DAYS, openInvoiceLabel, type ChildOverview } from '#lib/parent.ts';
	import { MAX_SCORE, periodLabel, scoreLabel } from '#lib/report.ts';

	import ChildCard from './ChildCard.svelte';

	let { child, today }: { child: ChildOverview; today: string } = $props();

	const next = $derived(child.nextSession);
	const report = $derived(child.latestReport);
	const invoices = $derived(child.openInvoices);
</script>

<section aria-labelledby="anak-{child.id}">
	<ChildCard {child} {today} />

	<div class="mt-6 rounded-base bg-pine px-4 py-5 text-mint sm:px-6">
		<h3 class="font-semibold">Latihan berikutnya</h3>
		{#if next}
			<p class="mt-1 text-2xl font-bold">{sessionDay(next.date, today)}</p>
			<p class="text-2xl font-bold tabular-nums">{next.startTime} sampai {next.endTime}</p>
			<p class="mt-3 wrap-anywhere">{next.title}</p>
			<p class="wrap-anywhere">
				{next.location ?? 'Tempat belum diisi'}{next.coachName ? `, bersama ${next.coachName}` : ''}
			</p>
		{:else}
			<p class="mt-1 text-lg">
				{child.isActive ? 'Belum ada jadwal. Pengurus klub yang mengisinya.' : 'Tidak ada jadwal.'}
			</p>
		{/if}
	</div>

	<dl class="mt-2 divide-y divide-line border-b border-line">
		<div class="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 py-4">
			<dt class="font-semibold">Tagihan SPP</dt>
			<dd class="sm:text-right">
				{#if invoices}
					<span class="block text-lg font-semibold tabular-nums">Sisa {rupiah(invoices.amount)}</span>
					<span class={invoices.dueDate < today ? 'block font-semibold text-late' : 'block text-moss'}>
						{openInvoiceLabel(invoices, today)}
					</span>
				{:else}
					<span class="block">Tidak ada yang perlu dibayar</span>
				{/if}
				<a
					href="/ortu/{child.id}/tagihan"
					aria-label="Lihat tagihan {child.name}"
					class="inline-flex min-h-11 items-center font-semibold underline underline-offset-4 hover:decoration-4 active:decoration-2"
				>
					Lihat tagihan
				</a>
			</dd>
		</div>
		<div class="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 py-4">
			<dt class="font-semibold">Kehadiran {ATTENDANCE_DAYS} hari terakhir</dt>
			<dd class="tabular-nums sm:text-right">
				<span class="block">
					{#if child.attendance.total > 0}
						<strong>{child.attendance.present}</strong> dari {child.attendance.total} latihan
					{:else}
						Belum ada absensi
					{/if}
				</span>
				<a
					href="/ortu/{child.id}/jadwal"
					aria-label="Lihat jadwal dan kehadiran {child.name}"
					class="inline-flex min-h-11 items-center font-semibold underline underline-offset-4 hover:decoration-4 active:decoration-2"
				>
					Lihat jadwal dan kehadiran
				</a>
			</dd>
		</div>
		<div class="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 py-4">
			<dt class="font-semibold">Rapor terakhir</dt>
			<dd class="sm:text-right">
				{#if report}
					<span class="block font-semibold wrap-anywhere">
						Rata-rata {scoreLabel(report.average)} dari {MAX_SCORE}
					</span>
					<span class="block text-moss">{periodLabel(report.period)}</span>
					<a
						href="/ortu/{child.id}/rapor"
						aria-label="Lihat rapor {child.name}"
						class="inline-flex min-h-11 items-center font-semibold underline underline-offset-4 hover:decoration-4 active:decoration-2"
					>
						Lihat rapor
					</a>
				{:else}
					Belum ada rapor
				{/if}
			</dd>
		</div>
	</dl>
</section>
