import { requireAdmin } from "../../_lib/admin-auth.js";

export async function onRequestGet({ request, env }) {
  const auth = await requireAdmin(request, env);
  if (!auth.ok) return auth.response;
  if (!env.DB) return Response.json({ error: "پایگاه داده تنظیم نشده است." }, { status: 503 });

  const url = new URL(request.url);
  const limit = Math.min(100, Math.max(1, Number.parseInt(url.searchParams.get("limit") || "50", 10) || 50));
  const offset = Math.max(0, Number.parseInt(url.searchParams.get("offset") || "0", 10) || 0);
  const from = url.searchParams.get("from");
  const to = url.searchParams.get("to");

  let query = "SELECT id, completed_at, reference_price, floor_min, floor_max, ceiling_min, ceiling_max, question_count, order_result, answer_history_json FROM game_results";
  const conditions = [];
  const values = [];
  if (from && /^\d{4}-\d{2}-\d{2}$/.test(from)) { conditions.push("completed_at >= ?"); values.push(`${from}T00:00:00.000Z`); }
  if (to && /^\d{4}-\d{2}-\d{2}$/.test(to)) { conditions.push("completed_at < ?"); values.push(`${to}T23:59:59.999Z`); }
  if (conditions.length) query += " WHERE " + conditions.join(" AND ");
  query += " ORDER BY id DESC LIMIT ? OFFSET ?";

  try {
    const rows = await env.DB.prepare(query).bind(...values, limit, offset).all();
    const countQuery = "SELECT COUNT(*) AS total FROM game_results" + (conditions.length ? " WHERE " + conditions.join(" AND ") : "");
    const count = await env.DB.prepare(countQuery).bind(...values).first();
    const results = (rows.results || []).map(row => ({
      ...row,
      order_result: Boolean(row.order_result),
      answer_history: JSON.parse(row.answer_history_json || "[]")
    }));
    return Response.json({ results, total: count?.total || 0, limit, offset }, {
      headers: { "Cache-Control": "no-store" }
    });
  } catch {
    return Response.json({ error: "خواندن نتایج انجام نشد." }, { status: 500 });
  }
}
