import { useState } from "react";
import { submitPublicForm } from "./recaptcha";

const empty = { parent_name: "", email: "", phone: "", student_grade: "", subject: "", message: "" };

export default function EnquiryForm({ supabase }) {
  const [f, setF] = useState(empty);
  const [state, setState] = useState({ busy: false, error: "", sent: false });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  async function onSubmit(e) {
    e.preventDefault();
    if (!supabase) return setState({ busy: false, error: "Enquiries are off in demo mode.", sent: false });
    setState({ busy: true, error: "", sent: false });
    try {
      await submitPublicForm(supabase, "enquiry", f);
      setF(empty);
      setState({ busy: false, error: "", sent: true });
    } catch (err) {
      setState({ busy: false, error: err.message, sent: false });
    }
  }

  return (
    <section className="hf-contact" id="enquiry" aria-labelledby="hf-contact-title">
      <div className="hf-contact-intro">
        <span className="section-kicker">GET IN TOUCH</span>
        <h2 id="hf-contact-title">Ask about tutoring</h2>
        <p>Tell me a little about your child and what they’re working on. I’ll reply by email to talk about next steps.</p>
        <ul className="hf-points">
          <li>Grades 1 to 12</li>
          <li>Online lessons over Google Meet</li>
          <li>Homework and feedback in one portal</li>
        </ul>
      </div>

      <div className="hf-card">
        {state.sent ? (
          <div className="hf-sent">
            <h3>Enquiry sent</h3>
            <p className="hf-muted">Thanks for getting in touch. You’ll get a reply at the email address you gave.</p>
            <button className="learn-button" onClick={() => setState({ busy: false, error: "", sent: false })}>Send another enquiry</button>
          </div>
        ) : (
          <form className="hf-form" onSubmit={onSubmit}>
            <div className="hf-row">
              <label>Your name<input required autoComplete="name" value={f.parent_name} onChange={set("parent_name")} maxLength={120} /></label>
              <label>Email<input required type="email" autoComplete="email" value={f.email} onChange={set("email")} maxLength={200} /></label>
            </div>
            <div className="hf-row">
              <label>Phone <span className="hf-opt">optional</span><input type="tel" autoComplete="tel" value={f.phone} onChange={set("phone")} maxLength={40} /></label>
              <label>Student’s grade
                <select value={f.student_grade} onChange={set("student_grade")}>
                  <option value="">Choose a grade</option>
                  {Array.from({ length: 12 }, (_, i) => <option key={i} value={`Grade ${i + 1}`}>Grade {i + 1}</option>)}
                </select>
              </label>
            </div>
            <label>Subject<input value={f.subject} onChange={set("subject")} placeholder="e.g. Math, Science" maxLength={120} /></label>
            <label>Message<textarea required rows={4} value={f.message} onChange={set("message")} maxLength={3000}
              placeholder="Goals, areas of difficulty, preferred days…" /></label>
            {state.error && <p className="hf-error" role="alert">{state.error}</p>}
            <button className="portal-button" disabled={state.busy}>{state.busy ? "Sending…" : "Send enquiry"}</button>
            <p className="hf-fine">Protected by reCAPTCHA. Google’s <a href="https://policies.google.com/privacy">Privacy Policy</a> and <a href="https://policies.google.com/terms">Terms</a> apply.</p>
          </form>
        )}
      </div>
    </section>
  );
}
