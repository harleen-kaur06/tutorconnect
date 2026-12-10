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

  if (state.sent)
    return <div className="hf-note">Thanks — your enquiry is in. Harleen will reply by email, usually within a day.</div>;

  return (
    <form className="hf-form" onSubmit={onSubmit}>
      <h2>Ask about tutoring</h2>
      <label>Your name<input required value={f.parent_name} onChange={set("parent_name")} maxLength={120} /></label>
      <label>Email<input required type="email" value={f.email} onChange={set("email")} maxLength={200} /></label>
      <label>Phone (optional)<input type="tel" value={f.phone} onChange={set("phone")} maxLength={40} /></label>
      <label>Student's grade
        <select value={f.student_grade} onChange={set("student_grade")}>
          <option value="">Choose a grade</option>
          {Array.from({ length: 12 }, (_, i) => <option key={i} value={`Grade ${i + 1}`}>Grade {i + 1}</option>)}
        </select>
      </label>
      <label>Subject<input value={f.subject} onChange={set("subject")} placeholder="e.g. Math, Science" maxLength={120} /></label>
      <label>Message<textarea required rows={5} value={f.message} onChange={set("message")} maxLength={3000} /></label>
      {state.error && <p className="hf-error" role="alert">{state.error}</p>}
      <button disabled={state.busy}>{state.busy ? "Sending…" : "Send enquiry"}</button>
      <p className="hf-fine">Protected by reCAPTCHA. Google's <a href="https://policies.google.com/privacy">Privacy Policy</a> and <a href="https://policies.google.com/terms">Terms</a> apply.</p>
    </form>
  );
}
