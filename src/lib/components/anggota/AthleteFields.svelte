<script lang="ts">
	import FormField from '#lib/components/FormField.svelte';
	import type { Errors, Values } from '#lib/account-form.ts';
	import type { GuardianValues } from '#lib/member-form.ts';
	import GuardianFields from './GuardianFields.svelte';
	import StatusField from './StatusField.svelte';

	interface Props {
		values: Values;
		errors: Errors;
		editing?: boolean;
		teams: { id: string; name: string }[];
		guardians: GuardianValues[];
		guardianErrors: Errors[];
		today: string;
	}
	let { values, errors, editing = false, teams, guardians, guardianErrors, today }: Props = $props();
</script>

<div class="grid gap-6 sm:grid-cols-2">
	<div class="sm:col-span-2">
		<FormField name="fullName" label="Nama lengkap anak" error={errors.fullName}>
			{#snippet children(control)}
				<input {...control} type="text" required autocomplete="off" value={values.fullName ?? ''} />
			{/snippet}
		</FormField>
	</div>
	<FormField name="birthDate" label="Tanggal lahir" error={errors.birthDate}>
		{#snippet children(control)}
			<input {...control} type="date" required max={today} value={values.birthDate ?? ''} />
		{/snippet}
	</FormField>
	<FormField name="gender" label="Jenis kelamin" error={errors.gender}>
		{#snippet children(control)}
			<select {...control} required value={values.gender ?? ''}>
				<option value="">Pilih</option>
				<option value="L">Laki-laki</option>
				<option value="P">Perempuan</option>
			</select>
		{/snippet}
	</FormField>
	<FormField name="teamId" label="Kelompok" optional error={errors.teamId}>
		{#snippet children(control)}
			<select {...control} value={values.teamId ?? ''}>
				<option value="">Belum ada kelompok</option>
				{#each teams as team (team.id)}<option value={team.id}>{team.name}</option>{/each}
			</select>
		{/snippet}
	</FormField>
	<FormField name="joinedAt" label="Tanggal bergabung" error={errors.joinedAt}>
		{#snippet children(control)}
			<input {...control} type="date" required value={values.joinedAt ?? ''} />
		{/snippet}
	</FormField>
	{#if editing}
		<StatusField
			value={values.status}
			error={errors.status}
			hint="Anak nonaktif tidak muncul di absensi dan tagihan baru. Riwayatnya tetap ada."
		/>
	{/if}
</div>

<GuardianFields initial={guardians} errors={guardianErrors} />
