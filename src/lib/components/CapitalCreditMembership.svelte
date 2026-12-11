<script lang="ts">
	import type { ICapitalCreditMembership } from '$lib/common/types';
	import { formatAmount, formatIsoDate, pageSlice } from '$lib/common/functions';
	import TablePager from '$lib/components/TablePager.svelte';

	let { membership }: { membership: ICapitalCreditMembership } = $props();

	let status = $derived(
		membership.estateRetireDate
			? `Estate retired ${formatIsoDate(membership.estateRetireDate)}`
			: membership.inactiveDate
				? `Inactive since ${formatIsoDate(membership.inactiveDate)}`
				: 'Active'
	);

	let allocationPage = $state(1);
	let allocationPageSize = $state(10);
	let transactionPage = $state(1);
	let transactionPageSize = $state(10);
	let pagedAllocations = $derived(pageSlice(membership.allocations, allocationPage, allocationPageSize));
	let pagedTransactions = $derived(pageSlice(membership.transactions, transactionPage, transactionPageSize));

	// Years whose per-patronage-type rows are shown.
	let expanded = $state<Record<number, boolean>>({});
	function toggle(year: number) {
		expanded[year] = !expanded[year];
	}

	const amountClass = (n: number) => (n < 0 ? 'text-right text-rose-700' : 'text-right');
</script>

<div class="space-y-6">
	<div class="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
		<div class="flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between">
			<div class="space-y-1 text-sm text-slate-600">
				<p class="text-xs font-semibold uppercase tracking-widest text-slate-400">Membership</p>
				<p class="text-lg font-semibold text-slate-900">
					#{membership.membershipid}
					{#if membership.name}<span class="font-normal text-slate-500"> · {membership.name}</span>{/if}
				</p>
				<p>Status: <span class="font-medium text-slate-800">{status}</span></p>
				<p>Member since: <span class="font-medium text-slate-800">{formatIsoDate(membership.membershipDate)}</span></p>
				<p>
					Good standing:
					<span class="font-medium text-slate-800">
						{membership.goodStanding === null ? '—' : membership.goodStanding ? 'Yes' : 'No'}
					</span>
				</p>
			</div>
			<dl class="grid grid-cols-2 gap-x-8 gap-y-3 text-sm sm:grid-cols-4">
				<div>
					<dt class="text-xs font-semibold uppercase tracking-wider text-slate-400">Allocated</dt>
					<dd class="text-lg font-semibold text-slate-900">{formatAmount(membership.totals.allocated)}</dd>
				</div>
				<div>
					<dt class="text-xs font-semibold uppercase tracking-wider text-slate-400">Retired</dt>
					<dd class="text-lg font-semibold text-slate-900">{formatAmount(membership.totals.retired)}</dd>
				</div>
				<div>
					<dt class="text-xs font-semibold uppercase tracking-wider text-slate-400">Discounted</dt>
					<dd class="text-lg font-semibold text-slate-900">{formatAmount(membership.totals.discounted)}</dd>
				</div>
				<div>
					<dt class="text-xs font-semibold uppercase tracking-wider text-slate-400">Unretired</dt>
					<dd class="text-lg font-semibold text-slate-900">{formatAmount(membership.totals.unretired)}</dd>
				</div>
				{#if membership.unclaimedRetiredAmount !== 0}
					<div>
						<dt class="text-xs font-semibold uppercase tracking-wider text-slate-400">Unclaimed retired</dt>
						<dd class="font-semibold text-slate-900">{formatAmount(membership.unclaimedRetiredAmount)}</dd>
					</div>
				{/if}
				{#if membership.nonissuedAmount !== 0}
					<div>
						<dt class="text-xs font-semibold uppercase tracking-wider text-slate-400">Non-issued</dt>
						<dd class="font-semibold text-slate-900">{formatAmount(membership.nonissuedAmount)}</dd>
					</div>
				{/if}
			</dl>
		</div>
	</div>

	<div class="space-y-3">
		<div class="flex items-baseline justify-between">
			<h4 class="text-lg font-semibold text-slate-900">Allocation History</h4>
			<span class="text-sm text-slate-500">Click a year to see it by patronage type</span>
		</div>
		<table class="table-compact">
			<thead>
				<tr>
					<th>Year</th>
					<th class="text-right">Patronage</th>
					<th class="text-right">Allocated</th>
					<th class="text-right">Retired</th>
					<th class="text-right">Discounted</th>
					<th class="text-right">Unretired</th>
				</tr>
			</thead>
			<tbody>
				{#if membership.allocations.length === 0}
					<tr>
						<td colspan="6" class="py-10 text-center text-sm text-slate-500">No allocation history on file.</td>
					</tr>
				{:else}
					{#each pagedAllocations as year (year.year)}
						<tr>
							<td>
								<button
									type="button"
									class="font-medium text-brand-700 hover:text-brand-800"
									aria-expanded={!!expanded[year.year]}
									onclick={() => toggle(year.year)}
								>
									<span class="inline-block w-3">{expanded[year.year] ? '▾' : '▸'}</span>
									{year.year}
								</button>
							</td>
							<td class="text-right">{formatAmount(year.patronage)}</td>
							<td class="text-right">{formatAmount(year.allocated)}</td>
							<td class="text-right">{formatAmount(year.retired)}</td>
							<td class="text-right">{formatAmount(year.discounted)}</td>
							<td class="text-right font-medium">{formatAmount(year.unretired)}</td>
						</tr>
						{#if expanded[year.year]}
							{#each year.byType as row, index (`${year.year}::${row.patronageType}::${index}`)}
								<tr class="!bg-slate-50 text-slate-600">
									<td class="pl-10 text-xs">Patronage type {row.patronageType || '—'}</td>
									<td class="text-right text-xs">{formatAmount(row.patronage)}</td>
									<td class="text-right text-xs">{formatAmount(row.allocated)}</td>
									<td class="text-right text-xs">{formatAmount(row.retired)}</td>
									<td class="text-right text-xs">{formatAmount(row.discounted)}</td>
									<td class="text-right text-xs">{formatAmount(row.unretired)}</td>
								</tr>
							{/each}
						{/if}
					{/each}
				{/if}
			</tbody>
		</table>
		<TablePager
			total={membership.allocations.length}
			bind:page={allocationPage}
			bind:pageSize={allocationPageSize}
			label="years"
		/>
	</div>

	<div class="space-y-3">
		<h4 class="text-lg font-semibold text-slate-900">Transactions</h4>
		<table class="table-compact">
			<thead>
				<tr>
					<th>Post Date</th>
					<th>Type</th>
					<th>Year</th>
					<th>Patronage Type</th>
					<th>Allocation Type</th>
					<th class="text-right">Amount</th>
					<th>Journal</th>
					<th>Reference</th>
				</tr>
			</thead>
			<tbody>
				{#if membership.transactions.length === 0}
					<tr>
						<td colspan="8" class="py-10 text-center text-sm text-slate-500">No capital credit transactions on file.</td>
					</tr>
				{:else}
					{#each pagedTransactions as tx, index (`${tx.postDate}::${tx.journal}::${tx.set}::${index}`)}
						<tr>
							<td>{formatIsoDate(tx.postDate)}</td>
							<td>{tx.typeLabel} <span class="text-xs text-slate-400">({tx.type})</span></td>
							<td>{tx.year ?? '—'}</td>
							<td>{tx.patronageType ?? '—'}</td>
							<td>{tx.allocationType ?? '—'}</td>
							<td class={amountClass(tx.amount)}>{formatAmount(tx.amount)}</td>
							<td>{tx.journal ?? '—'}</td>
							<td>{tx.reference ?? ''}</td>
						</tr>
					{/each}
				{/if}
			</tbody>
		</table>
		<TablePager
			total={membership.transactions.length}
			bind:page={transactionPage}
			bind:pageSize={transactionPageSize}
			label="transactions"
		/>
	</div>
</div>
