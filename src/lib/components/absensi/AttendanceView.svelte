<script lang="ts">
	import type { AttendanceRecords, AttendanceSheet } from '#lib/attendance.ts';
	import AttendanceForm from './AttendanceForm.svelte';
	import AttendanceSummary from './AttendanceSummary.svelte';
	import { longDate } from '#lib/format.ts';

	interface Props {
		data: { today: string; sheet: AttendanceSheet; usesSampleData: boolean };
		form: { records: AttendanceRecords; missing: string[] } | null;
		backHref: string;
	}
	let { data, form, backHref }: Props = $props();
	const session = $derived(data.sheet.session);
</script>

<svelte:head>
	<title>Absensi {session.teamName} | Ritma</title>
</svelte:head>

<a
	href={backHref}
	class="-ml-2 inline-flex min-h-11 items-center px-2 font-semibold underline underline-offset-4 hover:bg-mint active:bg-line"
>
	Kembali ke jadwal
</a>
<h1 class="mt-2 text-4xl sm:text-5xl">Absensi {session.teamName}</h1>
<p class="mt-2 text-lg">
	{longDate(session.date)}, {session.startTime} sampai {session.endTime}
</p>
<p>{[session.title, session.location].filter(Boolean).join(', ')}</p>
{#if data.usesSampleData}
	<p class="mt-1 text-moss">Halaman ini masih memakai data contoh.</p>
{/if}

<div class="mt-6">
	{#if session.date > data.today}
		<p class="max-w-prose text-lg">Absensi baru bisa diisi pada hari latihannya.</p>
	{:else if data.sheet.athletes.length === 0}
		<p class="max-w-prose text-lg">
			Belum ada anak aktif di {session.teamName}, jadi belum ada yang bisa diabsen.
		</p>
	{:else}
		{#if session.attendanceRecorded}
			<AttendanceSummary sheet={data.sheet} />
		{/if}
		{#key session.id}
			<AttendanceForm sheet={data.sheet} submitted={form} />
		{/key}
	{/if}
</div>
