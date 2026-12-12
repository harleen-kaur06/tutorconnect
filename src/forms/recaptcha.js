// reCAPTCHA v3 helper. Put your SITE key here (it's public, safe in the repo).
export const RECAPTCHA_SITE_KEY = import.meta.env.VITE_RECAPTCHA_SITE_KEY || ""

let loading;
function loadRecaptcha() {
  if (window.grecaptcha?.execute) return Promise.resolve();
  if (!loading) {
    loading = new Promise((resolve, reject) => {
      const s = document.createElement("script");
      s.src = `https://www.google.com/recaptcha/api.js?render=${RECAPTCHA_SITE_KEY}`;
      s.async = true;
      s.onload = () => window.grecaptcha.ready(resolve);
      s.onerror = () => reject(new Error("reCAPTCHA failed to load"));
      document.head.appendChild(s);
    });
  }
  return loading;
}

// Call right before submitting a form. Tokens expire after 2 minutes, so never cache them.
export async function getCaptchaToken(action) {
  await loadRecaptcha();
  return window.grecaptcha.execute(RECAPTCHA_SITE_KEY, { action });
}

// Sends a public form through the edge function with a fresh token.
export async function submitPublicForm(supabase, form, fields) {
  const token = await getCaptchaToken(form);
  const { data, error } = await supabase.functions.invoke("public-forms", {
    body: { form, token, ...fields },
  });
  if (error) {
    let msg = "Something went wrong. Try again.";
    try { msg = (await error.context.json()).error ?? msg; } catch {}
    throw new Error(msg);
  }
  return data;
}
