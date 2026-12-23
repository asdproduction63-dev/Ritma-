<script lang="ts">
	let { text, href, action }: { text: string; href: string; action: string } = $props();
</script>

<p class="max-w-prose text-lg">{text}</p>
<a
	{href}
	class="mt-4 inline-flex min-h-11 items-center rounded-base bg-pine px-5 font-semibold text-mint hover:bg-moss active:bg-pine"
>
	{action}
</a>
