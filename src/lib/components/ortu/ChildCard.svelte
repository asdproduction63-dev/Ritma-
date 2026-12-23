<script lang="ts">
	import { ageInYears } from '#lib/format.ts';
	import type { ChildProfile } from '#lib/parent.ts';

	let { child, today }: { child: ChildProfile; today: string } = $props();

	const facts = $derived([
		{ label: 'Umur', value: child.birthDate ? `${ageInYears(child.birthDate, today)} tahun` : 'Belum diisi' },
		{ label: 'Level', value: child.level ?? 'Belum ada' },
		{ label: 'Kelompok', value: child.teamName ?? 'Belum ada' },
		{ label: 'Pelatih', value: child.coachName ?? 'Belum ada' }
	]);
</script>

<header>
	<h2 id="anak-{child.id}" class="text-3xl wrap-anywhere">
		<a
			href="/ortu/{child.id}/jadwal"
			class="inline-block min-h-11 underline decoration-2 underline-offset-4 hover:decoration-4 active:bg-line"
		>
			{child.name}
		</a>
	</h2>
	<p class="mt-1 text-lg wrap-anywhere">{child.clubName}{child.isActive ? '' : ' (nonaktif)'}</p>
	<dl class="mt-4 grid grid-cols-2 gap-x-6 gap-y-3 sm:flex sm:flex-wrap sm:gap-x-10">
		{#each facts as fact (fact.label)}
			<div class="min-w-0">
				<dt class="text-moss">{fact.label}</dt>
				<dd class="text-lg font-semibold wrap-anywhere">{fact.value}</dd>
			</div>
		{/each}
	</dl>
</header>
