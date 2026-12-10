import { useEffect, useState } from "react";
import { submitPublicForm } from "./recaptcha";

export default function TestimonialSlider({ supabase }) {
  const [enabled, setEnabled] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [formEnabled, setFormEnabled] = useState(false);
  const [items, setItems] = useState([]);
  const [i, setI] = useState(0);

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
  }, []);

  // Auto-advance every 7s unless the visitor prefers reduced motion
  useEffect(() => {
    if (items.length < 2 || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = setInterval(() => setI((n) => (n + 1) % items.length), 7000);
    return () => clearInterval(t);
  }, [items.length]);

  if (!enabled) return null;
  const t = items[i];

  return (
    <section className="hf-slider" aria-roledescription="carousel" aria-label="What families say">
      <h2>What families say</h2>
      {t ? (
        <figure key={t.id} aria-live="polite">
          {t.rating && <div className="hf-stars" aria-label={`${t.rating} out of 5`}>{"★".repeat(t.rating)}{"☆".repeat(5 - t.rating)}</div>}
          <blockquote>{t.message}</blockquote>
          <figcaption>{t.author_name}{t.relation && <span>, {t.relation}</span>}</figcaption>
        </figure>
      ) : <p>No feedback yet.</p>}
      {items.length > 1 && (
        <div className="hf-controls">
          <button aria-label="Previous" onClick={() => setI((i - 1 + items.length) % items.length)}>‹</button>
          {items.map((_, n) => (
            <button key={n} className={n === i ? "on" : ""} aria-label={`Show feedback ${n + 1}`} onClick={() => setI(n)} />
          ))}
          <button aria-label="Next" onClick={() => setI((i + 1) % items.length)}>›</button>
        </div>
      )}
      {formEnabled && (formOpen ? <FeedbackForm supabase={supabase} onDone={() => setFormOpen(false)} /> :
        <button className="hf-link" onClick={() => setFormOpen(true)}>Share your feedback</button>)}
    </section>
  );
}

function FeedbackForm({ supabase, onDone }) {
  const [f, setF] = useState({ author_name: "", relation: "", message: "", rating: 5 });
  const [st, setSt] = useState({ busy: false, error: "", sent: false });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  async function onSubmit(e) {
    e.preventDefault();
    setSt({ busy: true, error: "", sent: false });
    try { await submitPublicForm(supabase, "testimonial", f); setSt({ busy: false, error: "", sent: true }); }
    catch (err) { setSt({ busy: false, error: err.message, sent: false }); }
  }

  if (st.sent) return <p className="hf-note">Thank you! Your feedback will appear once it's approved. <button className="hf-link" onClick={onDone}>Close</button></p>;
  return (
    <form className="hf-form" onSubmit={onSubmit}>
      <label>Your name<input required maxLength={80} value={f.author_name} onChange={set("author_name")} /></label>
      <label>You are… (optional)<input maxLength={80} placeholder="e.g. Parent of a Grade 4 student" value={f.relation} onChange={set("relation")} /></label>
      <label>Rating
        <select value={f.rating} onChange={set("rating")}>{[5,4,3,2,1].map((r) => <option key={r} value={r}>{r} star{r > 1 ? "s" : ""}</option>)}</select>
      </label>
      <label>Your feedback<textarea required minLength={10} maxLength={1000} rows={4} value={f.message} onChange={set("message")} /></label>
      {st.error && <p className="hf-error" role="alert">{st.error}</p>}
      <button disabled={st.busy}>{st.busy ? "Sending…" : "Submit feedback"}</button>
    </form>
  );
}
