<script lang="ts">
	import AttendanceView from '#lib/components/absensi/AttendanceView.svelte';
	import { scheduleHref } from '#lib/schedule.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	const backHref = $derived(
		scheduleHref({ view: 'hari', date: data.sheet.session.date, teamId: null }, data.today)
	);
</script>

<AttendanceView {data} {form} {backHref} />
