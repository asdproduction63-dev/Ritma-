<script lang="ts">
	let { setup }: { setup: { coaches: number; teams: number; athletes: number } } = $props();

	const steps = $derived([
		{ done: setup.coaches > 0, label: 'Tambah pelatih', href: '/pelatih/baru' },
		{ done: setup.teams > 0, label: 'Buat kelompok latihan', href: '/kelompok/baru' },
		{ done: setup.athletes > 0, label: 'Tambah data anak', href: '/anak/baru' }
	]);
</script>

<section aria-labelledby="siapkan" class="mt-8 max-w-2xl">
	<h2 id="siapkan" class="text-2xl">Siapkan klub Anda</h2>
	<p class="mt-2">Jadwal dan tagihan bisa dibuat setelah data ini diisi.</p>
	<ol class="mt-4 divide-y divide-line border-y border-line">
		{#each steps as step, i (step.href)}
			<li class="flex min-h-14 items-center gap-4 py-1">
				<span class="font-semibold tabular-nums">{i + 1}.</span>
				{#if step.done}
					<span class="text-moss">{step.label}</span>
					<span class="ml-auto font-semibold">Sudah ada</span>
				{:else}
					<a
						href={step.href}
						class="inline-flex min-h-11 items-center font-semibold underline underline-offset-4 hover:decoration-4 active:decoration-2"
					>
						{step.label}
					</a>
				{/if}
			</li>
		{/each}
	</ol>
</section>
