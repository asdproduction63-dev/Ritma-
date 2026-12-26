<script lang="ts">
	import AthleteFields from '#lib/components/anggota/AthleteFields.svelte';
	import MemberForm from '#lib/components/anggota/MemberForm.svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	const reportLink =
		'inline-flex min-h-11 items-center font-semibold underline underline-offset-4 hover:decoration-4 active:decoration-2';
</script>

<svelte:head><title>Ubah data anak | Ritma</title></svelte:head>

<h1 class="text-4xl sm:text-5xl">Ubah data anak</h1>
<div class="mt-6 flex max-w-2xl flex-wrap items-center justify-between gap-x-6 gap-y-1 rounded-base bg-mint px-4 py-3">
	<p>
		Level terkini
		<strong class="block text-2xl wrap-anywhere">{data.currentLevel ?? 'Belum ada'}</strong>
	</p>
	<div class="flex flex-wrap gap-x-6">
		{#if data.reportHref}
			<a href={data.reportHref} class={reportLink}>Buka rapor bulan ini</a>
		{/if}
		<a href={data.historyHref} class={reportLink}>Riwayat rapor</a>
		<a href={data.attendanceHref} class={reportLink}>Riwayat kehadiran</a>
		<a href={data.accountHref} class={reportLink}>Akun orang tua</a>
	</div>
	<p class="w-full text-moss">Level berubah saat rapor diisi.</p>
</div>
<MemberForm cancelHref="/anak" rejected={!!form}>
	<AthleteFields
		values={form?.values ?? data.values}
		errors={form?.errors ?? {}}
		editing
		teams={data.teams}
		guardians={form?.guardians ?? data.guardians}
		guardianErrors={form?.guardianErrors ?? []}
		today={data.today}
	/>
</MemberForm>
