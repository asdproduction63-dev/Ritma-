<script lang="ts">
	import ReportOverview from '#lib/components/rapor/ReportOverview.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<ReportOverview
	{data}
	base="/latihan/rapor"
	emptyText="Belum ada anak di kelompok yang Anda bina pada bulan ini. Pengurus klub yang mengatur pembina dan anggota kelompok."
/>
