import { secretKey } from "../_shared/keys.ts";
// One edge function for every public form.
// Deploy: supabase functions deploy public-forms --no-verify-jwt
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.4";
import { verifyRecaptcha } from "../_shared/recaptcha.ts";
import { sendGmail } from "../_shared/gmail.ts";

const ALLOWED_ORIGINS = ["https://harleen-kaur06.github.io", "http://localhost:5173"];

function cors(origin: string | null) {
  return {
    "Access-Control-Allow-Origin": origin && ALLOWED_ORIGINS.includes(origin) ? origin : ALLOWED_ORIGINS[0],
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
  };
}
const clean = (v: unknown, max: number) =>
  typeof v === "string" ? v.trim().slice(0, max) : "";

Deno.serve(async (req) => {
  const headers = { ...cors(req.headers.get("origin")), "Content-Type": "application/json" };
  if (req.method === "OPTIONS") return new Response("ok", { headers });
  const reply = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers });

  let body: any;
  try { body = await req.json(); } catch { return reply(400, { error: "Invalid request." }); }

  const { form, token } = body ?? {};
  const actions: Record<string, string> = {
    enquiry: "enquiry",
    testimonial: "testimonial",
    register: "register",   // pre-check for the parent registration form
    login: "login",         // pre-check for sign-in
  };
  const action = actions[form];
  if (!action) return reply(400, { error: "Unknown form." });

  const captcha = await verifyRecaptcha(token, action);
  if (!captcha.ok) return reply(403, { error: "We couldn't confirm you're human. Refresh the page and try again." });

  const admin = createClient(Deno.env.get("SUPABASE_URL")!, secretKey());

  if (form === "enquiry") {
    const row = {
      parent_name: clean(body.parent_name, 120),
      email: clean(body.email, 200),
      phone: clean(body.phone, 40) || null,
      student_grade: clean(body.student_grade, 20) || null,
      subject: clean(body.subject, 120) || null,
      message: clean(body.message, 3000),
      captcha_score: captcha.score,
    };
    if (!row.parent_name || !/^\S+@\S+\.\S+$/.test(row.email) || !row.message)
      return reply(400, { error: "Add your name, a valid email and a message." });

    const { error } = await admin.from("enquiries").insert(row);
    if (error) return reply(500, { error: "Couldn't send your enquiry. Try again in a minute." });

    try {
      const { data: tutor } = await admin.from("profiles").select("id,email").eq("role", "tutor").limit(1).maybeSingle();
      if (tutor?.email) {
        await sendGmail(admin, tutor.id, tutor.email, `New enquiry from ${row.parent_name}`,
          `Name: ${row.parent_name}\nEmail: ${row.email}\nPhone: ${row.phone || "-"}\n` +
          `Grade: ${row.student_grade || "-"}\nSubject: ${row.subject || "-"}\n\n${row.message}\n\n` +
          `Reply directly to ${row.email}, or view all enquiries in the portal: ${Deno.env.get("APP_URL") || ""}\n`);
      }
    } catch (e) {
      console.error("enquiry email failed:", e instanceof Error ? e.message : e);
    }
    return reply(200, { ok: true });
  }

  if (form === "testimonial") {
    const { data: setting } = await admin.from("site_settings")
      .select("value").eq("key", "testimonial_form_enabled").maybeSingle();
    if (setting && setting.value === false) return reply(403, { error: "Feedback is closed right now." });

    const rating = Number(body.rating);
    const row = {
      author_name: clean(body.author_name, 80),
      relation: clean(body.relation, 80) || null,
      message: clean(body.message, 1000),
      rating: rating >= 1 && rating <= 5 ? Math.round(rating) : null,
      status: "pending",
    };
    if (!row.author_name || row.message.length < 10)
      return reply(400, { error: "Add your name and at least a sentence of feedback." });

    const { error } = await admin.from("testimonials").insert(row);
    if (error) return reply(500, { error: "Couldn't save your feedback. Try again in a minute." });
    return reply(200, { ok: true });
  }

  // register / login: captcha passed, let the client continue
  return reply(200, { ok: true });
});
