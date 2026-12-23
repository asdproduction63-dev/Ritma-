<script lang="ts">
	import logo from '#lib/assets/ritma-logo.svg';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();
</script>

<main class="mx-auto max-w-lg px-4 pt-10 pb-16 sm:pt-16">
	<img src={logo} alt="Ritma" width="132" height="43" class="mb-10" />
	{@render children()}
</main>
