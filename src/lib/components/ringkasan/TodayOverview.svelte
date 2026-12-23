<script lang="ts">
	import type { DashboardSummary } from '#lib/dashboard.ts';
	import { rupiah } from '#lib/format.ts';

	let { summary, today }: { summary: DashboardSummary; today: string } = $props();

	const sessions = $derived(summary.todaySessions);
	const scheduled = $derived(sessions.reduce((sum, s) => sum + s.athleteCount, 0));
	const pending = $derived(sessions.filter((s) => !s.attendanceRecorded));
	const late = $derived(summary.unpaidInvoices.filter((i) => i.dueDate < today));
	const lateTotal = $derived(late.reduce((sum, i) => sum + i.amount - i.paidAmount, 0));
	const dueToday = $derived(summary.unpaidInvoices.filter((i) => i.dueDate === today).length);

	const items = $derived([
		{
			href: '#sesi',
			value: sessions.length,
			label: 'sesi latihan',
			detail: sessions.length > 0 ? `${scheduled} anak dijadwalkan` : 'Tidak ada jadwal'
		},
		{
			href: '#sesi',
			value: pending.length,
			label: 'sesi belum diabsen',
			detail:
				sessions.length === 0
					? 'Tidak ada yang perlu diabsen'
					: pending.length > 0
						? pending.map((s) => s.teamName).join(', ')
						: 'Semua sudah diisi'
		},
		{
			href: '#tagihan',
			value: late.length,
			label: 'tagihan terlambat',
			detail:
				(late.length > 0 ? `Sisa ${rupiah(lateTotal)}` : 'Tidak ada tunggakan') +
				(dueToday > 0 ? `, ${dueToday} lagi jatuh tempo hari ini` : '')
		}
	]);
</script>

<section aria-labelledby="hari-ini" class="mb-10">
	<h2 id="hari-ini" class="text-2xl">Ringkasan hari ini</h2>
	<ul
		class="mt-4 divide-y divide-line border-y-2 border-pine sm:grid sm:grid-cols-3 sm:divide-x sm:divide-y-0"
	>
		{#each items as item (item.label)}
			<li class="sm:not-first:pl-5">
				<a
					href={item.href}
					class="group flex h-full items-center gap-4 py-4 pr-4 hover:bg-mint active:bg-line sm:items-start"
				>
					<span class="min-w-10 text-4xl leading-none font-bold tabular-nums">{item.value}</span>
					<span>
						<span class="block font-semibold underline-offset-4 group-hover:underline">
							{item.label}
						</span>
						<span class="block text-moss">{item.detail}</span>
					</span>
				</a>
			</li>
		{/each}
	</ul>
</section>
