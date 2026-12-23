<script lang="ts">
	let { title, retryHref, retryLabel }: { title: string; retryHref: string; retryLabel: string } =
		$props();
</script>

<div role="alert" class="max-w-prose">
	<h2 class="text-2xl text-late">{title}</h2>
	<p class="mt-2">Data klub tidak bisa diambil. Periksa koneksi internet, lalu muat lagi.</p>
	<a
		href={retryHref}
		data-sveltekit-reload
		class="mt-4 inline-flex min-h-11 items-center rounded-base bg-pine px-5 font-semibold text-mint hover:bg-moss active:bg-pine"
	>
		{retryLabel}
	</a>
</div>
