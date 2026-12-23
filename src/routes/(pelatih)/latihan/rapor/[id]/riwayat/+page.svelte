<script lang="ts">
	import ReportHistoryView from '#lib/components/rapor/ReportHistoryView.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<ReportHistoryView {data} base="/latihan/rapor" />
