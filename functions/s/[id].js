// GET /s/:id -> 302 redirect to the right app with the schedule loaded.
// Gives short, clean personal links like  https://<site>/s/ab12cd9k

export async function onRequestGet(context) {
  const { params, env, request } = context;
  const base = new URL(request.url);
  let target = "/";
  if (env.SCHEDULES) {
    const raw = await env.SCHEDULES.get("sched:" + params.id);
    if (raw) {
      const rec = JSON.parse(raw);
      const app = rec.app === "day-planner" ? "day-planner" : "activity-tracker";
      target = "/" + app + ".html?s=" + encodeURIComponent(params.id);
    } else {
      target = "/?missing=" + encodeURIComponent(params.id);
    }
  }
  return Response.redirect(new URL(target, base).toString(), 302);
}
