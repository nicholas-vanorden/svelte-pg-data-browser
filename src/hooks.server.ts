import type { ServerInit } from '@sveltejs/kit'
import { ensureSchema } from '$lib/server/schema'

// Runs once when the server starts, before the first request is handled.
export const init: ServerInit = async () => {
	// Logs its own failures and never throws, so the app always starts.
	await ensureSchema()
}
