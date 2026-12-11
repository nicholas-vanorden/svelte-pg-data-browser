<script lang="ts">
	import type { ICapitalCreditMembership } from '$lib/common/types';
	import CapitalCreditMembership from '$lib/components/CapitalCreditMembership.svelte';

	// Capital credits for a customer. They belong to the customer's membership(s),
	// not to an account, so this loads on its own and ignores the selected account.
	let { customerid }: { customerid: string } = $props();

	let memberships = $state<ICapitalCreditMembership[]>([]);
	let loading = $state(true);
	let loadError = $state<string | null>(null);
	let request = 0;

	async function load(id: string) {
		loading = true;
		loadError = null;
		const current = ++request;
		try {
			const response = await fetch(`/api/customer/${encodeURIComponent(id)}/capital-credits`);
			if (!response.ok) {
				throw new Error(`Failed to load capital credits: ${response.status}`);
			}
			const json = await response.json();
			if (!Array.isArray(json.memberships)) {
				throw new Error('Capital credit response missing memberships');
			}
			if (current === request) memberships = json.memberships;
		} catch (error: unknown) {
			if (current === request) loadError = error instanceof Error ? error.message : String(error);
		} finally {
			if (current === request) loading = false;
		}
	}

	$effect(() => {
		load(customerid);
	});
</script>

<div class="space-y-3">
	<div class="flex items-baseline justify-between">
		<h3 class="text-xl font-semibold text-slate-900">Capital Credits</h3>
		{#if !loading && !loadError && memberships.length > 1}
			<span class="text-sm text-slate-500">{memberships.length} memberships</span>
		{/if}
	</div>

	{#if loading}
		<p class="rounded-xl border border-slate-200 bg-white py-10 text-center text-sm text-slate-500">
			Loading capital credits...
		</p>
	{:else if loadError}
		<div class="rounded-xl border border-slate-200 bg-white py-10 text-center text-sm text-rose-600">
			<p>{loadError}</p>
			<button
				type="button"
				class="mt-2 font-medium text-brand-700 hover:text-brand-800"
				onclick={() => load(customerid)}
			>
				Retry loading capital credits
			</button>
		</div>
	{:else if memberships.length === 0}
		<p class="rounded-xl border border-slate-200 bg-white py-10 text-center text-sm text-slate-500">
			No capital credit membership on file for this customer.
		</p>
	{:else}
		<div class="space-y-8">
			{#each memberships as membership (membership.membershipid)}
				<CapitalCreditMembership {membership} />
			{/each}
		</div>
	{/if}
</div>
