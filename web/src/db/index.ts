import "server-only"
import { drizzle } from "drizzle-orm/sqlite-proxy"
import * as schema from "./schema"

// Cloudflare D1 has no client-library driver usable from a plain Node
// server (drizzle-orm/d1 requires a Worker's native D1Database binding).
// This calls D1's REST query API directly and adapts its response shape
// (rows as {col: val} objects) into what drizzle-orm/sqlite-proxy expects
// (rows as positional value arrays) - confirmed by reading
// drizzle-orm/sqlite-proxy/session.js's mapAllResult/mapGetResult.
type D1ApiResponse = {
  success?: boolean
  errors?: { message?: string }[]
  result?: { results?: Record<string, unknown>[] }[]
}

async function fetchD1Endpoint(
  endpoint: "query" | "batch",
  payload: unknown
): Promise<D1ApiResponse> {
  const proxyUrl = process.env.D1_PROXY_URL?.replace(/\/+$/, "")
  const proxySecret = process.env.D1_PROXY_SECRET
  const useProxy = Boolean(proxyUrl && proxySecret)

  const url = useProxy
    ? `${proxyUrl}/${endpoint}`
    : `https://api.cloudflare.com/client/v4/accounts/${process.env.CLOUDFLARE_ACCOUNT_ID}/d1/database/${process.env.CLOUDFLARE_DATABASE_ID}/query`

  const token = useProxy ? proxySecret! : process.env.CLOUDFLARE_D1_TOKEN

  for (let attempt = 0; attempt < 2; attempt++) {
    const res = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(8_000),
    })

    const text = await res.text()
    let data: D1ApiResponse | null = null
    try {
      data = JSON.parse(text)
    } catch {
      data = null
    }

    if (!data) {
      if (attempt === 0) {
        await new Promise((r) => setTimeout(r, 250))
        continue
      }
      throw new Error(`D1 returned non-JSON response (HTTP ${res.status})`)
    }

    if (!res.ok || !data.success) {
      const message = data.errors?.[0]?.message ?? `D1 query failed (HTTP ${res.status})`
      if (attempt === 0 && res.status >= 500) {
        await new Promise((r) => setTimeout(r, 250))
        continue
      }
      throw new Error(message)
    }

    return data
  }

  throw new Error("D1 query failed after retry")
}

async function queryD1(sql: string, params: unknown[]) {
  const data = await fetchD1Endpoint("query", { sql, params })
  const rows: Record<string, unknown>[] = data.result?.[0]?.results ?? []
  return { rows: rows.map((row) => Object.values(row)) }
}

/**
 * Execute multiple SQL statements in a single HTTP roundtrip when D1_PROXY_URL
 * is configured, falling back to sequential queryD1 calls otherwise.
 */
export async function batchD1(statements: Array<{ sql: string; params: unknown[] }>) {
  if (statements.length === 0) return []
  const proxyUrl = process.env.D1_PROXY_URL?.replace(/\/+$/, "")
  const proxySecret = process.env.D1_PROXY_SECRET

  if (proxyUrl && proxySecret) {
    const data = await fetchD1Endpoint("batch", { statements })
    return (data.result ?? []).map((r) => ({
      rows: (r.results ?? []).map((row) => Object.values(row)),
    }))
  }

  const results = []
  for (const stmt of statements) {
    results.push(await queryD1(stmt.sql, stmt.params))
  }
  return results
}

export const db = drizzle(
  async (sql, params, method) => {
    const { rows } = await queryD1(sql, params)
    // sqlite-proxy's session.js expects different shapes per method:
    // "get" wants a single flat row directly as `rows` (mapGetResult does
    // `const row = rows` then `!row` to detect "not found" - it does NOT
    // do rows[0] itself). Critically, on zero matches we must return
    // `undefined`, NOT `[]` - an empty array is truthy, so `!row` fails to
    // detect "not found" and mapResultRow() builds a garbage non-null object
    // from it. This exact bug silently broke Auth.js's getUserByAccount:
    // it returned a truthy {emailVerified: null} object instead of null for
    // brand-new sign-ins, so Auth.js took the "user already exists" branch
    // and skipped createUser entirely, inserting a null userId into session.
    // "all"/"values"/"run" want the full array of rows, unchanged.
    if (method === "get") {
      return { rows: rows[0] }
    }
    return { rows }
  },
  { schema }
)
