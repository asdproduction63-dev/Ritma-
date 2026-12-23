<script lang="ts">
	import AppShell from '#lib/components/AppShell.svelte';
	import type { LayoutProps } from './$types';

	let { data, children }: LayoutProps = $props();

	const links = [
		{ href: '/latihan', label: 'Latihan' },
		{ href: '/latihan/rapor', label: 'Rapor' }
	];
</script>

<AppShell clubName={data.clubName} {links}>{@render children()}</AppShell>
