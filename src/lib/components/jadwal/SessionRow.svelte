<script lang="ts">
	import { sessionState, type ScheduledSession } from '#lib/schedule.ts';

	interface Props {
		session: ScheduledSession;
		today: string;
		now: string;
		/** Alamat dasar halaman absensi, berbeda untuk pengurus dan pelatih. */
		base?: string;
	}
	let { session, today, now, base = '/jadwal' }: Props = $props();
	const status = $derived(sessionState(session, today, now));
	const details = $derived(
		[session.coachName, session.location, `${session.athleteCount} anak`].filter(Boolean).join(', ')
	);
</script>

<li class="grid gap-x-6 gap-y-2 py-4 sm:grid-cols-[7.5rem_1fr] sm:items-start lg:grid-cols-[7.5rem_1fr_auto]">
	<p class="text-lg font-semibold tabular-nums">
		{session.startTime}
		<span class="text-base font-normal sm:block">sampai {session.endTime}</span>
	</p>
	<div class="min-w-0">
		<p class="text-lg font-semibold">{session.teamName}</p>
		<p>{session.title}</p>
		<p>{details}</p>
		{#if session.note}<p class="mt-1">Catatan: {session.note}</p>{/if}
	</div>
	{#if status !== 'akan-datang'}
		<div class="flex flex-wrap items-center gap-x-4 sm:col-start-2 lg:col-start-3">
			{#if session.presentCount !== null}
				<p>{session.presentCount} dari {session.athleteCount} hadir</p>
			{:else if status === 'belum-mulai'}
				<p>Belum mulai</p>
			{/if}
			<a
				href="{base}/{session.id}/absensi"
				aria-label="{status === 'diabsen' ? 'Ubah' : 'Isi'} absensi {session.teamName}, {session.startTime}"
				class={[
					'inline-flex min-h-11 items-center font-semibold underline-offset-4',
					status === 'perlu-diabsen'
						? 'rounded-base bg-ball px-4 text-pine hover:underline active:bg-mint'
						: 'underline hover:decoration-4 active:decoration-2'
				]}
			>
				{status === 'diabsen' ? 'Ubah absensi' : 'Isi absensi'}
			</a>
		</div>
	{/if}
</li>
