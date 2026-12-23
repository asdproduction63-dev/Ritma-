<script lang="ts">
	import ReportOverview from '#lib/components/rapor/ReportOverview.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<ReportOverview
	{data}
	base="/rapor"
	emptyText="Klub ini belum punya anak aktif pada bulan ini."
/>
