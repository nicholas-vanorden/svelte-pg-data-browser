import type { RequestHandler } from './$types'
import { error, json } from '@sveltejs/kit'
import { getCapitalCredits } from '$lib/server/capitalCredit'

// Capital credit memberships for a customer (customerid in the slug).
export const GET: RequestHandler = async ({ params }) => {
	if (!params.slug) {
		throw error(400, 'Customer ID is required')
	}

	try {
		const memberships = await getCapitalCredits(params.slug)
		return json({ memberships })
	} catch (err) {
		console.error(
			{
				errorMessage: err instanceof Error ? err.message : String(err),
				errorStack: err instanceof Error ? err.stack : undefined
			},
			'getCapitalCredits failed'
		)
		throw error(500, 'Unable to load capital credits')
	}
}
