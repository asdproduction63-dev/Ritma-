<script lang="ts">
	import type { TodaySession } from '#lib/dashboard.ts';

	let { sessions }: { sessions: TodaySession[] } = $props();
	const pending = $derived(sessions.filter((s) => !s.attendanceRecorded).length);
</script>

<section aria-labelledby="sesi" class="rounded-base bg-pine p-5 text-mint sm:p-8">
	<h2 id="sesi" class="text-3xl sm:text-4xl">Latihan hari ini</h2>
	{#if sessions.length === 0}
		<p class="mt-4 max-w-prose text-lg">
			Tidak ada latihan hari ini. Sesi muncul di sini pada hari latihannya.
		</p>
	{:else}
		<p class="mt-2 text-lg">
			{sessions.length} sesi, {pending === 0
				? 'semua absensi sudah diisi'
				: `${pending} belum diabsen`}
		</p>
		<ul class="mt-6 divide-y divide-moss border-t border-moss">
			{#each sessions as s (s.id)}
				<li class="grid gap-x-6 gap-y-2 py-5 sm:grid-cols-[7.5rem_1fr_auto] sm:items-start">
					<p class="text-xl font-semibold tabular-nums">
						{s.startTime}
						<span class="text-base font-normal sm:block">sampai {s.endTime}</span>
					</p>
					<div class="min-w-0">
						<p class="text-xl font-semibold">{s.teamName}</p>
						<p>{s.title}</p>
						<p>{[s.coachName, s.location, `${s.athleteCount} anak`].filter(Boolean).join(', ')}</p>
					</div>
					{#if s.attendanceRecorded}
						<p class="py-1">Sudah diabsen</p>
					{:else}
						<p class="justify-self-start rounded-base bg-ball px-3 py-1 font-semibold text-pine">
							Belum diabsen
						</p>
					{/if}
				</li>
			{/each}
		</ul>
	{/if}
</section>
