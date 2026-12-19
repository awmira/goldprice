import { requireAdmin } from "../../_lib/admin-auth.js";

export async function onRequestGet({ request, env }) {
  const auth = await requireAdmin(request, env);
  if (!auth.ok) return auth.response;
  if (!env.DB) return Response.json({ error: "پایگاه داده تنظیم نشده است." }, { status: 503 });

  try {
    const stats = await env.DB.prepare(`
      SELECT COUNT(*) AS total,
             ROUND(AVG(reference_price), 2) AS avg_reference_price,
             ROUND(AVG(question_count), 1) AS avg_question_count,
             SUM(CASE WHEN order_result = 1 THEN 1 ELSE 0 END) AS sell_count,
             SUM(CASE WHEN order_result = 0 THEN 1 ELSE 0 END) AS buy_count
      FROM game_results
    `).first();
    return Response.json(stats || {}, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return Response.json({ error: "دریافت آمار انجام نشد." }, { status: 500 });
  }
}
