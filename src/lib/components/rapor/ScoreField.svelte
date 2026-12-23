<script lang="ts">
	import { MAX_SCORE, scoreField, scoreScale, type AspectId } from '#lib/report.ts';

	interface Props {
		aspect: { id: AspectId; label: string };
		value: number | undefined;
		missing: boolean;
		onpick: (score: number) => void;
	}
	let { aspect, value, missing, onpick }: Props = $props();
	const meaning = $derived(scoreScale.find((s) => s.value === value)?.label);
</script>

<fieldset class="py-5">
	<legend class="contents">
		<span class="flex flex-wrap items-baseline justify-between gap-x-4">
			<span class="text-lg font-semibold">{aspect.label}</span>
			<span class={missing ? 'font-semibold text-late' : 'text-moss'} aria-live="polite">
				{meaning ?? (missing ? 'Pilih nilainya' : 'Belum dinilai')}
			</span>
		</span>
	</legend>
	<div class="mt-2 grid grid-cols-5 gap-2">
		{#each scoreScale as step (step.value)}
			<label
				class="relative flex min-h-12 items-center justify-center rounded-base border-2 border-pine text-lg font-semibold tabular-nums hover:bg-mint active:bg-line has-checked:bg-pine has-checked:text-mint has-focus-visible:outline-3 has-focus-visible:outline-offset-3 has-focus-visible:outline-pine"
			>
				<input
					type="radio"
					name={scoreField(aspect.id)}
					value={step.value}
					checked={value === step.value}
					onchange={() => onpick(step.value)}
					aria-label="{step.value} dari {MAX_SCORE}, {step.label}"
					class="absolute inset-0 scroll-mb-32 cursor-pointer appearance-none outline-none"
				/>
				{step.value}
			</label>
		{/each}
	</div>
</fieldset>
