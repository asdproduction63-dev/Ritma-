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

<a
	href="/riwayat/rapor"
	class="mt-8 -ml-2 inline-flex min-h-11 items-center px-2 font-semibold underline underline-offset-4 hover:bg-mint active:bg-line"
>
	Lihat riwayat rapor per tahun
</a>
