<script lang="ts">
	import AppShell from '#lib/components/AppShell.svelte';
	import type { LayoutProps } from './$types';

	let { data, children }: LayoutProps = $props();

	const links = [
		{ href: '/', label: 'Ringkasan' },
		{ href: '/jadwal', label: 'Jadwal', also: ['/riwayat/absensi'] },
		{ href: '/tagihan', label: 'Tagihan', also: ['/riwayat/tagihan'] },
		{ href: '/rapor', label: 'Rapor', also: ['/riwayat/rapor'] },
		{ href: '/klub', label: 'Klub', also: ['/anak', '/kelompok', '/pelatih', '/akses'] }
	];
</script>

<AppShell clubName={data.clubName} {links}>{@render children()}</AppShell>
