import PostgreSQL from '$lib/server/db_postgresql'
import type {
	ICapitalCreditAmounts,
	ICapitalCreditAllocationYear,
	ICapitalCreditMembership,
	ICapitalCreditTransaction
} from '$lib/common/types'

/**
 * Capital credits belong to a customer through their membership(s), not to an account:
 * every CC file is keyed by Customer ID + Membership ID (see data-def-doc.xlsx).
 *
 * Tables (loaded by go-csv2pg-migrator; read as loaded, including its column types):
 *   cc_members      one row per membership
 *   cc_prior_years  allocations per membership, year and patronage type
 *   cc_transaction  the capital credit ledger
 */

// Transaction Type codes, from the data definition (CC Transaction File).
const TRANSACTION_TYPES: Record<string, string> = {
	P: 'Patronage',
	S: 'Usage',
	A: 'Allocated',
	U: 'Unretired',
	D: 'Donated',
	N: 'Nonissue',
	C: 'Claimed'
}

type MemberRow = {
	membershipid: string
	name: string | null
	membership_date: string | null
	inactive_date: string | null
	estate_retire_date: string | null
	good_standing: boolean | null
	nonissued_amount: string | null
	unclaimed_retired_amount: string | null
}

type AllocationRow = {
	membershipid: string
	year: number
	patronage_type: string | null
	patronage_amount: string | null
	allocated_amount: string | null
	unretired_amount: string | null
	discounted_amount: string | null
}

type TransactionRow = {
	membershipid: string
	post_date: string | null
	period: string | null
	year: string | null
	transaction_type: string | null
	patronage_type: string | null
	allocation_type: string | null
	amount: string | null
	journal_number: string | null
	set_number: string | null
	reference: string | null
}

const num = (v: string | number | null | undefined): number => Number(v ?? 0) || 0
const round2 = (n: number): number => Math.round(n * 100) / 100
const emptyAmounts = (): ICapitalCreditAmounts => ({ patronage: 0, allocated: 0, retired: 0, discounted: 0, unretired: 0 })

function addAmounts(target: ICapitalCreditAmounts, row: AllocationRow): void {
	const allocated = num(row.allocated_amount)
	const unretired = num(row.unretired_amount)
	target.patronage += num(row.patronage_amount)
	target.allocated += allocated
	target.retired += allocated - unretired
	target.discounted += num(row.discounted_amount)
	target.unretired += unretired
}

function roundAmounts<T extends ICapitalCreditAmounts>(a: T): T {
	a.patronage = round2(a.patronage)
	a.allocated = round2(a.allocated)
	a.retired = round2(a.retired)
	a.discounted = round2(a.discounted)
	a.unretired = round2(a.unretired)
	return a
}

/** Allocation rows (one per year + patronage type) grouped by year, newest first. */
function groupAllocations(rows: AllocationRow[]): ICapitalCreditAllocationYear[] {
	const years = new Map<number, ICapitalCreditAllocationYear>()
	for (const row of rows) {
		let year = years.get(row.year)
		if (!year) {
			year = { year: row.year, ...emptyAmounts(), byType: [] }
			years.set(row.year, year)
		}
		addAmounts(year, row)
		const typeAmounts = { patronageType: row.patronage_type ?? '', ...emptyAmounts() }
		addAmounts(typeAmounts, row)
		year.byType.push(roundAmounts(typeAmounts))
	}
	return [...years.values()].map(roundAmounts).sort((a, b) => b.year - a.year)
}

async function tablesPresent(): Promise<Record<'members' | 'allocations' | 'transactions', boolean>> {
	const res = await PostgreSQL().query(
		`select to_regclass('public.cc_members') is not null as members,
		        to_regclass('public.cc_prior_years') is not null as allocations,
		        to_regclass('public.cc_transaction') is not null as transactions`
	)
	return res.rows[0]
}

/**
 * All capital credit memberships for a customer, each with its totals, allocation history
 * (by year, with a per-patronage-type breakdown) and transactions (newest first).
 * Returns [] when the customer has no membership or cc_members hasn't been loaded.
 */
export async function getCapitalCredits(customerid: string): Promise<ICapitalCreditMembership[]> {
	const db = PostgreSQL()
	const present = await tablesPresent()
	if (!present.members) return []

	const members: { rows: MemberRow[] } = await db.query(
		`select membershipid
		      , name
		      , to_char(membership_date, 'YYYY-MM-DD')    as membership_date
		      , to_char(inactive_date, 'YYYY-MM-DD')      as inactive_date
		      , to_char(estate_retire_date, 'YYYY-MM-DD') as estate_retire_date
		      , good_standing
		      , nonissued_amount
		      , unclaimed_retired_amount
		 from public.cc_members
		 where customerid = $1
		 order by membership_date nulls last, membershipid`,
		[customerid]
	)
	if (members.rows.length === 0) return []

	const allocations: { rows: AllocationRow[] } = present.allocations
		? await db.query(
				`select membershipid
				      , allocation_year::int as year
				      , trim(patronage_type) as patronage_type
				      , patronage_amount
				      , allocated_amount
				      , unretired_amount
				      , discounted_amount
				 from public.cc_prior_years
				 where customerid = $1 and allocation_year is not null
				 order by membershipid, allocation_year desc, patronage_type`,
				[customerid]
			)
		: { rows: [] }

	// cc_transaction loads patronage_type as NUMERIC (1 -> 1.00) and year as text with 0 for
	// conversion rows; both are normalised here rather than in the loader.
	const transactions: { rows: TransactionRow[] } = present.transactions
		? await db.query(
				`select membershipid
				      , to_char(post_date, 'YYYY-MM-DD') as post_date
				      , to_char(period, 'YYYYMM')        as period
				      , nullif(nullif(trim(year), ''), '0') as year
				      , upper(trim(transaction_type)) as transaction_type
				      , case
				          when patronage_type is null or patronage_type = 0 then null
				          when patronage_type = trunc(patronage_type) then trunc(patronage_type)::bigint::text
				          else patronage_type::text
				        end as patronage_type
				      , nullif(trim(allocation_type), '') as allocation_type
				      , amount
				      , nullif(nullif(trim(journal_number), ''), '0') as journal_number
				      , nullif(trim(set_number), '') as set_number
				      , nullif(trim(reference), '') as reference
				 from public.cc_transaction
				 where customerid = $1
				 order by post_date desc nulls last
				        , nullif(regexp_replace(journal_number, '\\D', '', 'g'), '')::bigint desc nulls last
				        , nullif(regexp_replace(set_number, '\\D', '', 'g'), '')::bigint desc nulls last`,
				[customerid]
			)
		: { rows: [] }

	return members.rows.map((m) => {
		const memberAllocations = allocations.rows.filter((r) => r.membershipid === m.membershipid)
		const totals = emptyAmounts()
		for (const row of memberAllocations) addAmounts(totals, row)

		const memberTransactions: ICapitalCreditTransaction[] = transactions.rows
			.filter((r) => r.membershipid === m.membershipid)
			.map((r) => {
				const type = r.transaction_type ?? ''
				return {
					postDate: r.post_date,
					period: r.period,
					year: r.year,
					type,
					typeLabel: TRANSACTION_TYPES[type] ?? type,
					patronageType: r.patronage_type,
					allocationType: r.allocation_type,
					amount: num(r.amount),
					journal: r.journal_number,
					set: r.set_number,
					reference: r.reference
				}
			})

		return {
			membershipid: m.membershipid,
			name: m.name ?? '',
			membershipDate: m.membership_date,
			inactiveDate: m.inactive_date,
			estateRetireDate: m.estate_retire_date,
			goodStanding: m.good_standing,
			nonissuedAmount: num(m.nonissued_amount),
			unclaimedRetiredAmount: num(m.unclaimed_retired_amount),
			totals: roundAmounts(totals),
			allocations: groupAllocations(memberAllocations),
			transactions: memberTransactions
		}
	})
}
