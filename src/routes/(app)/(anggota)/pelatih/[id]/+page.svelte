<script lang="ts">
	import CoachFields from '#lib/components/anggota/CoachFields.svelte';
	import MemberForm from '#lib/components/anggota/MemberForm.svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
</script>

<svelte:head><title>Ubah data pelatih | Ritma</title></svelte:head>

<h1 class="text-4xl sm:text-5xl">Ubah data pelatih</h1>
<MemberForm cancelHref="/pelatih" rejected={!!form}>
	<CoachFields values={form?.values ?? data.values} errors={form?.errors ?? {}} editing />
</MemberForm>

<section aria-labelledby="akun" class="mt-12 max-w-2xl border-t border-line pt-6">
	<h2 id="akun" class="text-2xl">Akun aplikasi</h2>
	<p class="mt-2">
		{data.hasAccount
			? 'Pelatih ini sudah bisa masuk dan mengisi absensi.'
			: 'Pelatih ini belum bisa masuk ke aplikasi.'}
	</p>
	<a
		href={data.accountHref}
		class="mt-3 inline-flex min-h-11 items-center rounded-base border-2 border-pine px-4 font-semibold hover:bg-mint active:bg-line"
	>
		{data.hasAccount ? 'Kelola akun' : 'Undang pelatih ini'}
	</a>
</section>
