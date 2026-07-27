// GET /api/schedules/:id            -> { app, data, updatedAt }        (public read)
// PUT /api/schedules/:id { data, editKey } -> { ok, updatedAt }        (creator only)

const MAX_BYTES = 300 * 1024;

async function sha256hex(str) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(str));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
function json(obj, status = 200) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "access-control-allow-origin": "*",
      "cache-control": "no-store",
    },
  });
}

export function onRequestOptions() {
  return new Response(null, {
    headers: {
      "access-control-allow-origin": "*",
      "access-control-allow-methods": "GET,POST,PUT,OPTIONS",
      "access-control-allow-headers": "content-type",
    },
  });
}

export async function onRequestGet(context) {
  const { params, env } = context;
  if (!env.SCHEDULES) return json({ error: "storage not configured" }, 500);
  const raw = await env.SCHEDULES.get("sched:" + params.id);
  if (!raw) return json({ error: "not found" }, 404);
  const rec = JSON.parse(raw);
  // never expose editKeyHash
  return json({ app: rec.app, data: rec.data, updatedAt: rec.updatedAt });
}

export async function onRequestPut(context) {
  const { request, params, env } = context;
  if (!env.SCHEDULES) return json({ error: "storage not configured" }, 500);
  const raw = await env.SCHEDULES.get("sched:" + params.id);
  if (!raw) return json({ error: "not found" }, 404);
  const rec = JSON.parse(raw);

  let body;
  try {
    body = await request.json();
  } catch (e) {
    return json({ error: "invalid JSON" }, 400);
  }
  if (!body || typeof body.data !== "object" || !body.data) return json({ error: "missing data" }, 400);
  const providedHash = await sha256hex(String(body.editKey || ""));
  if (providedHash !== rec.editKeyHash) return json({ error: "not allowed to edit this schedule" }, 403);
  if (JSON.stringify(body.data).length > MAX_BYTES) return json({ error: "schedule too large" }, 413);

  rec.data = body.data;
  rec.updatedAt = Date.now();
  await env.SCHEDULES.put("sched:" + params.id, JSON.stringify(rec));
  return json({ ok: true, updatedAt: rec.updatedAt });
}
