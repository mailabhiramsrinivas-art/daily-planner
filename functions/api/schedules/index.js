// POST /api/schedules  { app, data }  ->  { id, editKey }
// Creates a new shared schedule in KV. Returns a public id and a secret editKey
// (held only by the creator's browser) used later to authorize edits.

const APPS = ["day-planner", "activity-tracker"];
const MAX_BYTES = 300 * 1024; // guard against abuse / oversized payloads

const ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789"; // no ambiguous chars
function randomId(n) {
  const bytes = crypto.getRandomValues(new Uint8Array(n));
  let s = "";
  for (let i = 0; i < n; i++) s += ALPHABET[bytes[i] % ALPHABET.length];
  return s;
}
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

export async function onRequestPost(context) {
  const { request, env } = context;
  if (!env.SCHEDULES) return json({ error: "storage not configured" }, 500);

  let body;
  try {
    body = await request.json();
  } catch (e) {
    return json({ error: "invalid JSON" }, 400);
  }
  const app = body && body.app;
  const data = body && body.data;
  if (!APPS.includes(app)) return json({ error: "unknown app" }, 400);
  if (!data || typeof data !== "object") return json({ error: "missing data" }, 400);
  if (JSON.stringify(data).length > MAX_BYTES) return json({ error: "schedule too large" }, 413);

  const id = randomId(8);
  const editKey = randomId(28);
  const record = {
    app,
    data,
    editKeyHash: await sha256hex(editKey),
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };
  await env.SCHEDULES.put("sched:" + id, JSON.stringify(record));
  return json({ id, editKey });
}
