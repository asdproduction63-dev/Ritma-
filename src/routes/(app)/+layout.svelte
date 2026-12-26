<script lang="ts">
	import AppShell from '#lib/components/AppShell.svelte';
	import type { LayoutProps } from './$types';

	let { data, children }: LayoutProps = $props();

	const links = [
		{ href: '/', label: 'Ringkasan' },
		{ href: '/jadwal', label: 'Jadwal' },
		{ href: '/tagihan', label: 'Tagihan' },
		{ href: '/rapor', label: 'Rapor' },
		{ href: '/klub', label: 'Klub', also: ['/anak', '/kelompok', '/pelatih', '/akses'] }
	];
</script>

<AppShell clubName={data.clubName} {links}>{@render children()}</AppShell>
