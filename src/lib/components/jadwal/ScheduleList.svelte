<script lang="ts">
	import { dayName, shortDate } from '#lib/format.ts';
	import type { ScheduledSession } from '#lib/schedule.ts';
	import SessionRow from './SessionRow.svelte';

	interface Props {
		sessions: ScheduledSession[];
		dates: string[];
		today: string;
		now: string;
		base?: string;
	}

	let { sessions, dates, today, now, base }: Props = $props();

	const days = $derived(
		dates.map((date) => ({
			date,
			isToday: date === today,
			sessions: sessions.filter((s) => s.date === date)
		}))
	);
</script>

<ol class="divide-y divide-line border-y border-line">
	{#each days as day (day.date)}
		<li
			class={[
				'grid gap-x-8 md:grid-cols-[11rem_1fr]',
				day.isToday ? 'rounded-base bg-pine px-4 py-5 text-mint sm:px-6' : 'py-4 sm:px-6'
			]}
		>
			<h2 class={day.isToday ? 'pt-3 text-2xl' : 'text-xl md:pt-4'}>
				{dayName(day.date)}
				<span class="block text-base font-normal tracking-normal not-italic">
					{shortDate(day.date, today)}{day.isToday ? ', hari ini' : ''}
				</span>
			</h2>
			{#if day.sessions.length === 0}
				<p class={['py-1 md:pt-4', !day.isToday && 'text-moss']}>Tidak ada latihan</p>
			{:else}
				<ul class={['divide-y', day.isToday ? 'divide-moss' : 'divide-line']}>
					{#each day.sessions as session (session.id)}
						<SessionRow {session} {today} {now} {base} />
					{/each}
				</ul>
			{/if}
		</li>
	{/each}
</ol>
