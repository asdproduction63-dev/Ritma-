<script lang="ts">
	import { attendanceStatuses, statusField, type AttendanceStatus } from '#lib/attendance.ts';

	interface Props {
		athlete: { id: string; name: string };
		value: AttendanceStatus | undefined;
		missing: boolean;
		onpick: (status: AttendanceStatus) => void;
	}

	let { athlete, value, missing, onpick }: Props = $props();
</script>

<fieldset class="gap-x-6 py-3 sm:flex sm:items-center sm:justify-between">
	<legend class="contents">
		<span class="block text-lg font-semibold">
			{athlete.name}
			{#if missing}<span class="block text-base text-late">Belum diisi</span>{/if}
		</span>
	</legend>
	<div class="mt-2 grid grid-cols-4 gap-2 sm:mt-0 sm:w-96 sm:shrink-0">
		{#each attendanceStatuses as status (status.id)}
			<label
				class="relative flex min-h-12 items-center justify-center rounded-base border-2 border-pine font-semibold hover:bg-mint active:bg-line has-checked:bg-pine has-checked:text-mint has-focus-visible:outline-3 has-focus-visible:outline-offset-3 has-focus-visible:outline-pine has-[[value=alpa]:checked]:border-late has-[[value=alpa]:checked]:bg-late has-[[value=alpa]:checked]:text-white"
			>
				<input
					type="radio"
					name={statusField(athlete.id)}
					value={status.id}
					checked={value === status.id}
					onchange={() => onpick(status.id)}
					class="absolute inset-0 scroll-mb-32 cursor-pointer appearance-none outline-none"
				/>
				{status.label}
			</label>
		{/each}
	</div>
</fieldset>
