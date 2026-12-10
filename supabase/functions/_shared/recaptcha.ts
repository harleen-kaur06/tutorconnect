// Server-side reCAPTCHA v3 verification.
// Secret: supabase secrets set RECAPTCHA_SECRET=xxxx
export async function verifyRecaptcha(
  token: string | undefined,
  expectedAction: string,
  minScore = 0.5,
): Promise<{ ok: boolean; score: number; reason?: string }> {
  if (!token) return { ok: false, score: 0, reason: "missing-token" };
  const secret = Deno.env.get("RECAPTCHA_SECRET");
  if (!secret) return { ok: false, score: 0, reason: "server-misconfigured" };

  const res = await fetch("https://www.google.com/recaptcha/api/siteverify", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ secret, response: token }),
  });
  const data = await res.json();

  if (!data.success) return { ok: false, score: 0, reason: "invalid-token" };
  if (data.action !== expectedAction) return { ok: false, score: data.score, reason: "action-mismatch" };
  if (data.hostname && !["harleen-kaur06.github.io", "localhost"].includes(data.hostname))
    return { ok: false, score: data.score, reason: "bad-hostname" };
  if (data.score < minScore) return { ok: false, score: data.score, reason: "low-score" };
  return { ok: true, score: data.score };
}
