<script lang="ts">
	import { attendanceRate, type ArchivedSession } from '#lib/archive.ts';

	let { sessions }: { sessions: ArchivedSession[] } = $props();
	const percent = $derived(attendanceRate(sessions).percent);
</script>

<div class="rounded-base bg-pine px-4 py-5 text-mint sm:max-w-md sm:px-6">
	<p class="text-lg">
		<strong class="text-4xl font-bold tabular-nums">{percent}%</strong> hadir dari {sessions.length} latihan
	</p>
	<div class="mt-4 h-3 -skew-x-12 bg-moss" aria-hidden="true">
		<div class="h-full bg-mint" style:width="{percent}%"></div>
	</div>
</div>
