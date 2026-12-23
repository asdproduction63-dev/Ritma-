<script lang="ts">
	import type { SessionAttendance } from '#lib/dashboard.ts';
	import { pastDate } from '#lib/format.ts';

	let { sessions, today }: { sessions: SessionAttendance[]; today: string } = $props();
	const percent = (s: SessionAttendance) =>
		s.total === 0 ? 0 : Math.round((s.present / s.total) * 100);
	const latest = $derived(sessions[0]);
</script>

<section aria-labelledby="hadir">
	<h2 id="hadir" class="text-2xl">Kehadiran terakhir</h2>
	{#if !latest}
		<p class="mt-3">Belum ada absensi yang diisi. Persentase kehadiran muncul setelah absensi pertama disimpan.</p>
	{:else}
		<p class="mt-3 text-6xl font-bold tracking-tight">{percent(latest)}%</p>
		<p class="mt-1">
			{latest.present} dari {latest.total} anak hadir di latihan {latest.teamName},
			{pastDate(latest.date, today)}
		</p>
		<h3 class="mt-6 font-semibold">Hadir per sesi, {sessions.length} sesi terakhir</h3>
		<ul class="mt-3 space-y-3">
			{#each sessions as s (s.sessionId)}
				<li>
					<div class="flex justify-between gap-4">
						<span>{s.teamName}, {pastDate(s.date, today)}</span>
						<span class="font-semibold tabular-nums">{percent(s)}%</span>
					</div>
					<div class="mt-1 ml-1 h-3 -skew-x-[14deg] bg-mint" aria-hidden="true">
						<div class="h-full bg-moss" style:width="{percent(s)}%"></div>
					</div>
				</li>
			{/each}
		</ul>
	{/if}
</section>
