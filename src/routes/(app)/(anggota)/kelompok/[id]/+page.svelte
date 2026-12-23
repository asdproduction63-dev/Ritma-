<script lang="ts">
	import MemberForm from '#lib/components/anggota/MemberForm.svelte';
	import TeamFields from '#lib/components/anggota/TeamFields.svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
</script>

<svelte:head><title>Ubah kelompok | Ritma</title></svelte:head>

<h1 class="text-4xl sm:text-5xl">Ubah kelompok</h1>
<MemberForm cancelHref="/kelompok" rejected={!!form}>
	<TeamFields
		values={form?.values ?? data.values}
		errors={form?.errors ?? {}}
		editing
		coaches={data.coaches}
		athletes={data.athletes}
		teamId={data.teamId}
		checked={form?.checked ?? data.checked}
	/>
</MemberForm>
