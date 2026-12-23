<script lang="ts">
	import { untrack } from 'svelte';
	import FormField from '#lib/components/FormField.svelte';
	import type { Errors, Values } from '#lib/account-form.ts';
	import StatusField from './StatusField.svelte';

	interface Props {
		values: Values;
		errors: Errors;
		editing?: boolean;
		coaches: { id: string; name: string }[];
		athletes: { id: string; name: string; teamId: string | null; teamName: string | null }[];
		teamId: string | null;
		checked: string[];
	}
	let { values, errors, editing = false, coaches, athletes, teamId, checked }: Props = $props();

	let picked = $state(untrack(() => [...checked]));
	let search = $state('');
	const matches = (name: string) =>
		name.toLocaleLowerCase('id').includes(search.trim().toLocaleLowerCase('id'));
	const shown = $derived(athletes.filter((a) => matches(a.name)).length);
</script>

<div class="grid gap-6 sm:grid-cols-2">
	<FormField name="name" label="Nama kelompok" error={errors.name}>
		{#snippet children(control)}
			<input {...control} type="text" required autocomplete="off" value={values.name ?? ''} />
		{/snippet}
	</FormField>
	<FormField name="ageGroup" label="Kelompok umur" optional error={errors.ageGroup}>
		{#snippet children(control)}
			<input {...control} type="text" autocomplete="off" value={values.ageGroup ?? ''} />
		{/snippet}
	</FormField>
	<FormField name="coachId" label="Pelatih pembina" optional error={errors.coachId}>
		{#snippet children(control)}
			<select {...control} value={values.coachId ?? ''}>
				<option value="">Belum ditentukan</option>
				{#each coaches as coach (coach.id)}<option value={coach.id}>{coach.name}</option>{/each}
			</select>
		{/snippet}
	</FormField>
	<div>
		<FormField name="levelName" label="Jenjang level" optional error={errors.levelName}>
			{#snippet children(control)}
				<input {...control} type="text" autocomplete="off" value={values.levelName ?? ''} />
			{/snippet}
		</FormField>
		<p class="mt-1 text-moss">
			Dipakai di rapor, dari yang terendah. Pisahkan dengan koma, misalnya Pemula, Menengah, Mahir. Kalau
			kosong, dipakai Level 1 sampai Level 5.
		</p>
	</div>
	{#if editing}
		<StatusField
			value={values.status}
			error={errors.status}
			hint="Kelompok nonaktif tidak bisa dipilih untuk jadwal baru."
		/>
	{/if}
</div>

<fieldset class="mt-10">
	<legend class="text-2xl font-bold tracking-tight italic">Anggota kelompok</legend>
	{#if athletes.length === 0}
		<p class="mt-2">Belum ada anak aktif. Setelah kelompok disimpan, tambahkan anak dari halaman Anak.</p>
	{:else}
		<p class="mt-2" aria-live="polite">{picked.length} anak dipilih. Satu anak hanya bisa di satu kelompok.</p>
		<label for="cari-anggota" class="mt-4 block font-semibold">Cari nama</label>
		<input
			id="cari-anggota"
			type="search"
			autocomplete="off"
			bind:value={search}
			onkeydown={(e) => e.key === 'Enter' && e.preventDefault()}
			class="mt-1 block min-h-11 w-full rounded-base border-2 border-pine bg-white px-3 py-2"
		/>
		{#if shown === 0}<p class="mt-4">Tidak ada anak dengan nama itu.</p>{/if}
		<ul class="mt-4 divide-y divide-line border-y border-line">
			{#each athletes as athlete (athlete.id)}
				<li class={{ hidden: !matches(athlete.name) }}>
					{#if athlete.teamId !== null && athlete.teamId === teamId}
						<input type="hidden" name="semula" value={athlete.id} />
					{/if}
					<label class="flex min-h-14 cursor-pointer items-center gap-4 py-2 hover:bg-mint">
						<input
							type="checkbox"
							name="anggota"
							value={athlete.id}
							bind:group={picked}
							class="size-6 shrink-0 cursor-pointer accent-pine"
						/>
						<span class="min-w-0 wrap-anywhere">
							<span class="font-semibold">{athlete.name}</span>
							{#if athlete.teamId !== teamId}
								<span class="block text-moss">
									{athlete.teamName ? `Sekarang di ${athlete.teamName}` : 'Belum punya kelompok'}
								</span>
							{/if}
						</span>
					</label>
				</li>
			{/each}
		</ul>
	{/if}
</fieldset>
