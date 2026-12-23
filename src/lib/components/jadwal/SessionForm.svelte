<script lang="ts">
	import { tick, untrack } from 'svelte';
	import { enhance, type SubmitFunction } from '$app/forms';
	import FormField from '#lib/components/FormField.svelte';
	import type { CoachOption, TeamOption } from '#lib/schedule.ts';
	import {
		sessionFields,
		validateSession,
		type SessionErrors,
		type SessionValues
	} from '#lib/session-form.ts';

	interface Props {
		initial: SessionValues;
		/** Kesalahan dari server, misalnya saat JavaScript tidak aktif. */
		serverErrors?: SessionErrors;
		teams: TeamOption[];
		coaches: CoachOption[];
		cancelHref: string;
	}

	let { initial, serverErrors, teams, coaches, cancelHref }: Props = $props();

	let values = $state(untrack(() => ({ ...initial })));
	let errors = $state<SessionErrors>(untrack(() => serverErrors ?? {}));
	let attempted = $state(untrack(() => serverErrors !== undefined));
	let saving = $state(false);
	let saveError = $state('');
	let form: HTMLFormElement;

	const errorCount = $derived(Object.keys(errors).length);

	/** Kesalahan baru ditampilkan setelah percobaan simpan pertama, lalu mengikuti perubahan isian. */
	function recheck() {
		if (attempted) errors = validateSession(values).errors ?? {};
	}

	function pickTeam() {
		values.coachId = teams.find((t) => t.id === values.teamId)?.coachId ?? '';
	}

	async function focusFirstError() {
		await tick();
		const first = sessionFields.find((name) => errors[name]);
		if (first) form.querySelector<HTMLElement>(`[name="${first}"]`)?.focus();
	}

	const submit: SubmitFunction = ({ cancel }) => {
		attempted = true;
		saveError = '';
		errors = validateSession(values).errors ?? {};
		if (errorCount > 0) {
			cancel();
			void focusFirstError();
			return;
		}
		saving = true;
		return async ({ result, update }) => {
			if (result.type === 'error') {
				saveError = 'Jadwal belum tersimpan. Periksa koneksi internet, lalu tekan Simpan lagi.';
			} else if (result.type === 'failure') {
				errors = result.data?.errors ?? {};
				await focusFirstError();
			} else {
				await update({ reset: false });
			}
			saving = false;
		};
	};
</script>

<form
	bind:this={form}
	method="post"
	novalidate
	class="max-w-2xl"
	oninput={recheck}
	onchange={recheck}
	{@attach enhance(submit)}
>
	<div class="grid gap-6 sm:grid-cols-2">
		<FormField name="teamId" label="Kelompok" error={errors.teamId}>
			{#snippet children(control)}
				<select {...control} required bind:value={values.teamId} onchange={pickTeam}>
					<option value="">Pilih kelompok</option>
					{#each teams as team (team.id)}<option value={team.id}>{team.name}</option>{/each}
				</select>
			{/snippet}
		</FormField>
		<FormField name="coachId" label="Pelatih" optional error={errors.coachId}>
			{#snippet children(control)}
				<select {...control} bind:value={values.coachId}>
					<option value="">Belum ditentukan</option>
					{#each coaches as coach (coach.id)}<option value={coach.id}>{coach.name}</option>{/each}
				</select>
			{/snippet}
		</FormField>
		<div class="sm:col-span-2">
			<FormField name="title" label="Judul latihan" error={errors.title}>
				{#snippet children(control)}
					<input {...control} type="text" required maxlength="100" bind:value={values.title} />
				{/snippet}
			</FormField>
		</div>
		<div class="sm:col-span-2 sm:max-w-xs">
			<FormField name="date" label="Tanggal" error={errors.date}>
				{#snippet children(control)}
					<input {...control} type="date" required bind:value={values.date} />
				{/snippet}
			</FormField>
		</div>
		<FormField name="startTime" label="Jam mulai" error={errors.startTime}>
			{#snippet children(control)}
				<input {...control} type="time" required bind:value={values.startTime} />
			{/snippet}
		</FormField>
		<FormField name="endTime" label="Jam selesai" error={errors.endTime}>
			{#snippet children(control)}
				<input {...control} type="time" required bind:value={values.endTime} />
			{/snippet}
		</FormField>
		<div class="sm:col-span-2">
			<FormField name="location" label="Lokasi" optional error={errors.location}>
				{#snippet children(control)}
					<input {...control} type="text" maxlength="100" bind:value={values.location} />
				{/snippet}
			</FormField>
		</div>
		<div class="sm:col-span-2">
			<FormField name="note" label="Catatan" optional error={errors.note}>
				{#snippet children(control)}
					<textarea {...control} rows="3" maxlength="500" bind:value={values.note}></textarea>
				{/snippet}
			</FormField>
		</div>
	</div>

	<div role="alert" class="mt-6 font-semibold text-late empty:hidden">
		{#if errorCount > 0}<p>Ada {errorCount} isian yang perlu diperbaiki.</p>{/if}
		{#if saveError}<p>{saveError}</p>{/if}
	</div>

	<div class="mt-6 flex flex-wrap items-center gap-4">
		<button
			type="submit"
			disabled={saving}
			class="min-h-11 rounded-base bg-pine px-6 font-semibold text-mint hover:bg-moss active:bg-pine disabled:cursor-not-allowed disabled:bg-moss"
		>
			{saving ? 'Menyimpan...' : 'Simpan jadwal'}
		</button>
		<a
			href={cancelHref}
			class="inline-flex min-h-11 items-center px-2 font-semibold underline underline-offset-4 hover:bg-mint active:bg-line"
		>
			Batal
		</a>
	</div>
</form>
