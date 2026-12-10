import { useEffect, useRef, useState } from "react";
import { submitPublicForm } from "./recaptcha";

export default function TestimonialSlider({ supabase }) {
  const [enabled, setEnabled] = useState(false);
  const [formEnabled, setFormEnabled] = useState(false);
  const [items, setItems] = useState([]);
  const [i, setI] = useState(0);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!supabase) return; // demo mode
    (async () => {
      const { data: settings } = await supabase.from("site_settings").select("key,value");
      const s = Object.fromEntries((settings ?? []).map((r) => [r.key, r.value]));
      setEnabled(s.testimonials_enabled === true);
      setFormEnabled(s.testimonial_form_enabled === true);
      if (s.testimonials_enabled !== true) return;
      const { data } = await supabase.from("testimonials")
        .select("id,author_name,relation,message,rating")
        .eq("status", "approved")
        .order("sort_order").order("created_at", { ascending: false });
      setItems(data ?? []);
    })();
  }, [supabase]);

  useEffect(() => {
    if (items.length < 2 || open || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = setInterval(() => setI((n) => (n + 1) % items.length), 8000);
    return () => clearInterval(t);
  }, [items.length, open]);

  if (!enabled) return null;
  const t = items[i];
  const go = (n) => setI((n + items.length) % items.length);

  return (
    <section className="hf-reviews" id="testimonials" aria-label="What families say">
      <div className="section-intro">
        <span className="section-kicker">FROM FAMILIES</span>
        <h2>What parents say</h2>
      </div>

      {t ? (
        <div className="hf-quote-card">
          <figure key={t.id} className="hf-quote" aria-live="polite">
            <span className="hf-quote-mark" aria-hidden="true">“</span>
            {t.rating && <div className="hf-stars" aria-label={`${t.rating} out of 5 stars`}>{"★".repeat(t.rating)}<span>{"★".repeat(5 - t.rating)}</span></div>}
            <blockquote>{t.message}</blockquote>
            <figcaption><b>{t.author_name}</b>{t.relation && <span>{t.relation}</span>}</figcaption>
          </figure>
          {items.length > 1 && (
            <div className="hf-quote-nav">
              <button className="hf-arrow" aria-label="Previous review" onClick={() => go(i - 1)}>‹</button>
              <div className="hf-dots">
                {items.map((_, n) => (
                  <button key={n} className={n === i ? "on" : ""} aria-label={`Show review ${n + 1}`} onClick={() => setI(n)} />
                ))}
              </div>
              <button className="hf-arrow" aria-label="Next review" onClick={() => go(i + 1)}>›</button>
            </div>
          )}
        </div>
      ) : (
        <div className="hf-quote-card hf-empty">
          <p>No reviews yet. If your child has worked with Harleen, you can be the first family to share how it went.</p>
        </div>
      )}

      {formEnabled && (
        <div className="hf-center">
          <button className="learn-button" onClick={() => setOpen(true)}>Share your feedback</button>
        </div>
      )}
      {open && <FeedbackDialog supabase={supabase} onClose={() => setOpen(false)} />}
    </section>
  );
}

function FeedbackDialog({ supabase, onClose }) {
  const [f, setF] = useState({ author_name: "", relation: "", message: "", rating: 5 });
  const [st, setSt] = useState({ busy: false, error: "", sent: false });
  const first = useRef(null);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  useEffect(() => {
    first.current?.focus();
    const onKey = (e) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", onKey); document.body.style.overflow = ""; };
  }, [onClose]);

  async function onSubmit(e) {
    e.preventDefault();
    if (!supabase) return setSt({ busy: false, error: "Feedback is off in demo mode.", sent: false });
    setSt({ busy: true, error: "", sent: false });
    try { await submitPublicForm(supabase, "testimonial", f); setSt({ busy: false, error: "", sent: true }); }
    catch (err) { setSt({ busy: false, error: err.message, sent: false }); }
  }

  return (
    <div className="hf-overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="hf-dialog" role="dialog" aria-modal="true" aria-labelledby="hf-fb-title">
        <div className="hf-dialog-head">
          <h3 id="hf-fb-title">{st.sent ? "Thank you" : "Share your feedback"}</h3>
          <button className="hf-close" aria-label="Close" onClick={onClose}>×</button>
        </div>
        {st.sent ? (
          <>
            <p className="hf-muted">Your feedback has been sent. It will appear on this page once Harleen approves it.</p>
            <button className="portal-button" onClick={onClose}>Done</button>
          </>
        ) : (
          <form className="hf-form" onSubmit={onSubmit}>
            <div className="hf-row">
              <label>Your name<input ref={first} required maxLength={80} value={f.author_name} onChange={set("author_name")} /></label>
              <label>Rating
                <select value={f.rating} onChange={set("rating")}>
                  {[5, 4, 3, 2, 1].map((r) => <option key={r} value={r}>{"★".repeat(r)} ({r})</option>)}
                </select>
              </label>
            </div>
            <label>About you <span className="hf-opt">optional</span>
              <input maxLength={80} placeholder="e.g. Parent of a Grade 4 student" value={f.relation} onChange={set("relation")} />
            </label>
            <label>Your feedback
              <textarea required minLength={10} maxLength={1000} rows={4} value={f.message} onChange={set("message")}
                placeholder="What has changed for your child since starting tutoring?" />
            </label>
            {st.error && <p className="hf-error" role="alert">{st.error}</p>}
            <button className="portal-button" disabled={st.busy}>{st.busy ? "Sending…" : "Send feedback"}</button>
            <p className="hf-fine">Protected by reCAPTCHA. Google’s <a href="https://policies.google.com/privacy">Privacy Policy</a> and <a href="https://policies.google.com/terms">Terms</a> apply.</p>
          </form>
        )}
      </div>
    </div>
  );
}
