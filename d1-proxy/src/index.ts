interface D1Statement {
  sql: string
  params?: unknown[]
}

interface Env {
  DB: D1Database
  D1_PROXY_SECRET: string
}

function authorized(request: Request, env: Env): boolean {
  const secret = env.D1_PROXY_SECRET
  if (!secret) return false
  const header = request.headers.get("Authorization")
  if (!header || !header.startsWith("Bearer ")) return false
  const token = header.slice(7)
  if (token.length !== secret.length) return false
  let diff = 0
  for (let i = 0; i < token.length; i++) {
    diff |= token.charCodeAt(i) ^ secret.charCodeAt(i)
  }
  return diff === 0
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url)

    if (request.method === "GET" && url.pathname === "/health") {
      return Response.json({ ok: true })
    }

    if (!authorized(request, env)) {
      return Response.json(
        { success: false, errors: [{ message: "Unauthorized" }] },
        { status: 401 }
      )
    }

    if (request.method !== "POST") {
      return Response.json(
        { success: false, errors: [{ message: "Method not allowed" }] },
        { status: 405 }
      )
    }

    try {
      if (url.pathname === "/query") {
        const body = (await request.json()) as D1Statement
        const stmt = env.DB.prepare(body.sql).bind(...(body.params ?? []))
        const res = await stmt.all()
        return Response.json({
          success: true,
          result: [{ results: res.results ?? [] }],
        })
      }

      if (url.pathname === "/batch") {
        const body = (await request.json()) as { statements: D1Statement[] }
        const stmts = (body.statements ?? []).map((s) =>
          env.DB.prepare(s.sql).bind(...(s.params ?? []))
        )
        const results = await env.DB.batch(stmts)
        return Response.json({
          success: true,
          result: results.map((r) => ({ results: r.results ?? [] })),
        })
      }

      return Response.json(
        { success: false, errors: [{ message: "Not found" }] },
        { status: 404 }
      )
    } catch (err) {
      const message = err instanceof Error ? err.message : "D1 query failed"
      return Response.json(
        { success: false, errors: [{ message }] },
        { status: 500 }
      )
    }
  },
} satisfies ExportedHandler<Env>
