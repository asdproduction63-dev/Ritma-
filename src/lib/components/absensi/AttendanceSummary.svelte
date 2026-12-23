<script lang="ts">
	import { attendanceStatuses, type AttendanceSheet } from '#lib/attendance.ts';

	let { sheet }: { sheet: AttendanceSheet } = $props();

	const total = $derived(sheet.athletes.length);
	const groups = $derived(
		attendanceStatuses.map(({ id, label }) => ({
			id,
			label,
			names: sheet.athletes.filter((a) => sheet.records[a.id] === id).map((a) => a.name)
		}))
	);
	const present = $derived(groups[0].names.length);
	const absent = $derived(groups.slice(1).filter((g) => g.names.length > 0));
	const percent = $derived(Math.round((present / total) * 100));
</script>

<section aria-labelledby="ringkasan-sesi" class="mb-8 rounded-base bg-mint p-5 sm:p-6">
	<h2 id="ringkasan-sesi" class="text-2xl">Ringkasan tersimpan</h2>
	<div class="mt-3 grid gap-x-10 gap-y-4 sm:grid-cols-[auto_1fr]">
		<div>
			<p class="text-5xl font-bold tracking-tight">{percent}%</p>
			<p class="mt-1">{present} dari {total} anak hadir</p>
		</div>
		{#if absent.length === 0}
			<p class="self-center text-lg">Semua anak hadir di latihan ini.</p>
		{:else}
			<dl class="space-y-2">
				{#each absent as group (group.id)}
					<div>
						<dt class="font-semibold">{group.label}, {group.names.length} anak</dt>
						<dd>{group.names.join(', ')}</dd>
					</div>
				{/each}
			</dl>
		{/if}
	</div>
</section>
