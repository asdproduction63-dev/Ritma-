<script lang="ts">
	import ReportFormView from '#lib/components/rapor/ReportFormView.svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
</script>

<ReportFormView {data} {form} base="/latihan/rapor" />
