// POST /api/results — store only completed, anonymous game sessions.
const json = (data, status = 200) => Response.json(data, {
  status,
  headers: { "Cache-Control": "no-store" }
});

export async function onRequestPost({ request, env }) {
  if (!env.DB) return json({ error: "پایگاه داده تنظیم نشده است." }, 503);
  if (!request.headers.get("content-type")?.toLowerCase().includes("application/json")) {
    return json({ error: "درخواست نامعتبر است." }, 415);
  }

  const length = Number(request.headers.get("content-length") || 0);
  if (length > 100_000) return json({ error: "حجم اطلاعات بیش از حد مجاز است." }, 413);

  let body;
  try { body = await request.json(); } catch { return json({ error: "اطلاعات ارسالی معتبر نیست." }, 400); }

  const finite = value => typeof value === "number" && Number.isFinite(value);
  const validRange = value => value && finite(value.min) && finite(value.max) && value.min <= value.max;
  if (
    !finite(body.referencePrice) ||
    !validRange(body.floor) ||
    !validRange(body.ceiling) ||
    !Number.isInteger(body.questionCount) || body.questionCount < 1 || body.questionCount > 300 ||
    typeof body.orderResult !== "boolean" ||
    !Array.isArray(body.answerHistory) ||
    body.answerHistory.length !== body.questionCount ||
    body.answerHistory.length > 300
  ) return json({ error: "نتیجه بازی کامل نیست یا ساختار آن معتبر نیست." }, 400);

  const history = [];
  for (const [index, item] of body.answerHistory.entries()) {
    if (
      !item || item.number !== index + 1 ||
      !["floor-expand", "floor-binary", "ceiling-expand", "ceiling-binary", "order"].includes(item.stage) ||
      typeof item.answer !== "boolean" ||
      typeof item.question !== "string" || item.question.length > 500 ||
      (item.stage !== "order" && !finite(item.threshold)) ||
      (item.stage === "order" && item.threshold !== null)
    ) return json({ error: "تاریخچه پاسخ‌ها معتبر نیست." }, 400);

    history.push({
      number: item.number,
      stage: item.stage,
      threshold: item.threshold,
      answer: item.answer,
      question: item.question
    });
  }

  if (history[history.length - 1]?.stage !== "order") {
    return json({ error: "بازی هنوز به سؤال نهایی نرسیده است." }, 400);
  }

  try {
    const result = await env.DB.prepare(`
      INSERT INTO game_results
      (completed_at, reference_price, floor_min, floor_max, ceiling_min, ceiling_max,
       question_count, order_result, answer_history_json)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).bind(
      new Date().toISOString(),
      Math.round(body.referencePrice),
      Math.round(body.floor.min),
      Math.round(body.floor.max),
      Math.round(body.ceiling.min),
      Math.round(body.ceiling.max),
      body.questionCount,
      body.orderResult ? 1 : 0,
      JSON.stringify(history)
    ).run();

    return json({ ok: true, id: result.meta?.last_row_id ?? null }, 201);
  } catch {
    return json({ error: "ذخیره نتیجه در پایگاه داده انجام نشد." }, 500);
  }
}
