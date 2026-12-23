<script lang="ts">
	import { sessionDay } from '#lib/format.ts';
	import { UPCOMING_DAYS, type NextSession } from '#lib/parent.ts';

	let { sessions, today }: { sessions: NextSession[]; today: string } = $props();
</script>

<section aria-labelledby="mendatang">
	<h2 id="mendatang" class="text-2xl">Latihan mendatang</h2>
	{#if sessions.length === 0}
		<p class="mt-2">
			Belum ada jadwal untuk {UPCOMING_DAYS} hari ke depan. Jadwal tampil di sini setelah pengurus klub membuatnya.
		</p>
	{:else}
		<p class="mt-1">{sessions.length} latihan dalam {UPCOMING_DAYS} hari ke depan.</p>
		<ul class="mt-3 divide-y divide-line border-y border-line">
			{#each sessions as session (session.id)}
				<li class="grid gap-x-6 gap-y-1 py-4 sm:grid-cols-[11rem_1fr]">
					<p>
						<span class="text-lg font-semibold">{sessionDay(session.date, today)}</span>
						<span class="block tabular-nums">{session.startTime} sampai {session.endTime}</span>
					</p>
					<div class="min-w-0 wrap-anywhere">
						<p class="text-lg font-semibold">{session.title}</p>
						<p>
							{session.location ?? 'Tempat belum diisi'}{session.coachName
								? `, bersama ${session.coachName}`
								: ''}
						</p>
					</div>
				</li>
			{/each}
		</ul>
	{/if}
</section>
