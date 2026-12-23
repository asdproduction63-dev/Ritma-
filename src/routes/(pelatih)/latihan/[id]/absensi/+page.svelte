<script lang="ts">
	import AttendanceView from '#lib/components/absensi/AttendanceView.svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
</script>

<AttendanceView {data} {form} backHref="/latihan" />
