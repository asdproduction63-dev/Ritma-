<script lang="ts">
	import { enhance } from '$app/forms';
	import { page } from '$app/state';
	import FilterSelect from '#lib/components/FilterSelect.svelte';
	import ListHeader from '#lib/components/anggota/ListHeader.svelte';
	import MemberRow from '#lib/components/anggota/MemberRow.svelte';
	import PasswordReset from '#lib/components/anggota/PasswordReset.svelte';
	import { longDate, todayInJakarta } from '#lib/format.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	const roles = [
		{ value: '', label: 'Semua peran' },
		{ value: 'pengurus', label: 'Pengurus' },
		{ value: 'pelatih', label: 'Pelatih' },
		{ value: 'orang-tua', label: 'Orang tua' }
	];
	const asked = $derived(page.url.searchParams.get('peran'));
	const role = $derived(roles.find(({ value }) => value === asked)?.value ?? '');
	const shows = (value: string) => role === '' || role === value;

	const invited = (until: Date | null) =>
		until ? `Diundang, berlaku sampai ${longDate(todayInJakarta(until))}` : 'Belum punya akun';
	const withAccount = (rows: { email: string | null }[]) => rows.filter((r) => r.email).length;
</script>

<svelte:head><title>Akses klub | Ritma</title></svelte:head>

<ListHeader title="Akses klub" href="/akses/undang" action="Undang pengurus" />

<form action="/akses" data-sveltekit-reset="false" class="mt-6 flex flex-wrap items-end gap-3">
	<FilterSelect name="peran" label="Peran" value={role} options={roles} />
	<noscript>
		<button class="min-h-11 rounded-base border-2 border-pine px-4 font-semibold">Terapkan</button>
	</noscript>
</form>

{#if shows('pengurus')}
	<section aria-labelledby="pengurus" class="mt-8">
		<h2 id="pengurus" class="text-2xl">Pengurus</h2>
		<p class="mt-1">Pengurus bisa melihat dan mengubah semua data klub.</p>
		<ul class="mt-4 divide-y divide-line border-y border-line">
			{#each data.admins as admin (admin.userId)}
				<li class="py-3 wrap-anywhere">
					<p class="text-lg font-semibold">{admin.name}{admin.userId === data.userId ? ' (Anda)' : ''}</p>
					<p class="text-moss">{admin.email}</p>
					{#if admin.userId !== data.userId}
						<details open={form?.userId === admin.userId}>
							<summary
								class="inline-flex min-h-11 cursor-pointer items-center font-semibold underline underline-offset-4 hover:bg-mint active:bg-line"
							>
								Kelola akun {admin.name}
							</summary>
							<div class="max-w-2xl pb-3">
								<PasswordReset
									name={admin.name}
									phone={null}
									link={form?.userId === admin.userId ? form.resetLink : undefined}
									target={{ name: 'akun', value: admin.userId }}
								/>
								<p class="mt-6">
									Kalau akses pengurusnya dicabut, {admin.name} tidak bisa mengelola klub lagi. Data yang
									sudah diisinya tetap ada.
								</p>
								<form method="post" action="?/cabut" class="mt-3" {@attach enhance()}>
									<input type="hidden" name="akun" value={admin.userId} />
									<button
										aria-label="Cabut akses pengurus {admin.name}"
										class="min-h-11 rounded-base border-2 border-late px-4 font-semibold text-late hover:bg-late hover:text-paper active:bg-pine"
									>
										Cabut akses pengurus
									</button>
								</form>
							</div>
						</details>
					{/if}
				</li>
			{/each}
			{#each data.invitations as invitation (invitation.id)}
				<li class="flex flex-wrap items-center justify-between gap-x-6 gap-y-1 py-3">
					<div class="min-w-0 wrap-anywhere">
						<p class="text-lg font-semibold">{invitation.name}</p>
						<p class="text-moss">{invited(invitation.expiresAt)}</p>
					</div>
					<form method="post" action="?/batal" {@attach enhance()}>
						<input type="hidden" name="undangan" value={invitation.id} />
						<button
							aria-label="Batalkan undangan {invitation.name}"
							class="-ml-2 min-h-11 px-2 font-semibold underline underline-offset-4 hover:bg-mint active:bg-line sm:ml-0"
						>
							Batalkan undangan
						</button>
					</form>
				</li>
			{/each}
		</ul>
	</section>
{/if}

{#if shows('pelatih')}
	<section aria-labelledby="pelatih" class="mt-10">
		<h2 id="pelatih" class="text-2xl">Pelatih</h2>
		{#if data.coaches.length === 0}
			<p class="mt-2">Belum ada pelatih aktif.</p>
		{:else}
			<p class="mt-1">
				{withAccount(data.coaches)} dari {data.coaches.length} sudah punya akun. Pilih nama untuk mengundang atau
				mengelola akunnya.
			</p>
			<ul class="mt-4 divide-y divide-line border-y border-line">
				{#each data.coaches as coach (coach.id)}
					<MemberRow
						href="/pelatih/{coach.id}/akun"
						name={coach.name}
						detail={coach.email ?? invited(coach.invitedUntil)}
					/>
				{/each}
			</ul>
		{/if}
	</section>
{/if}

{#if shows('orang-tua')}
	<section aria-labelledby="orang-tua" class="mt-10">
		<h2 id="orang-tua" class="text-2xl">Orang tua</h2>
		{#if data.guardians.length === 0}
			<p class="mt-2">Belum ada orang tua yang dicatat di data anak.</p>
		{:else}
			<p class="mt-1">
				{withAccount(data.guardians)} dari {data.guardians.length} sudah punya akun. Pilih nama untuk mengundang
				atau mengelola akunnya.
			</p>
			<ul class="mt-4 divide-y divide-line border-y border-line">
				{#each data.guardians as guardian (guardian.id)}
					<MemberRow
						href="/anak/{guardian.athleteId}/akun"
						name={guardian.name}
						detail={guardian.email ?? invited(guardian.invitedUntil)}
						side="Wali {guardian.childName}"
					/>
				{/each}
			</ul>
		{/if}
	</section>
{/if}
