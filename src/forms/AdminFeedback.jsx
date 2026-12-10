// Put this inside the tutor/admin area of the portal.
import { useEffect, useState } from "react";

export default function AdminFeedback({ supabase }) {
  const [settings, setSettings] = useState({});
  const [rows, setRows] = useState([]);
  const [filter, setFilter] = useState("pending");
  const [enquiries, setEnquiries] = useState([]);
  const [msg, setMsg] = useState("");

  async function load() {
    if (!supabase) return; // demo mode
    const [{ data: s }, { data: t }, { data: e }] = await Promise.all([
      supabase.from("site_settings").select("key,value"),
      supabase.from("testimonials").select("*").order("created_at", { ascending: false }),
      supabase.from("enquiries").select("*").order("created_at", { ascending: false }).limit(50),
    ]);
    setSettings(Object.fromEntries((s ?? []).map((r) => [r.key, r.value])));
    setRows(t ?? []);
    setEnquiries(e ?? []);
  }
  useEffect(() => { load(); }, []);

  async function toggle(key) {
    const value = !(settings[key] === true);
    const { error } = await supabase.from("site_settings")
      .upsert({ key, value, updated_at: new Date().toISOString() });
    if (error) return setMsg("Couldn't save the setting: " + error.message);
    setSettings({ ...settings, [key]: value });
  }

  async function setStatus(id, status) {
    const { error } = await supabase.from("testimonials").update({ status }).eq("id", id);
    if (error) return setMsg("Couldn't update: " + error.message);
    setRows(rows.map((r) => (r.id === id ? { ...r, status } : r)));
  }

  async function remove(id) {
    if (!window.confirm("Delete this feedback permanently?")) return;
    await supabase.from("testimonials").delete().eq("id", id);
    setRows(rows.filter((r) => r.id !== id));
  }

  async function setEnquiryStatus(id, status) {
    await supabase.from("enquiries").update({ status }).eq("id", id);
    setEnquiries(enquiries.map((r) => (r.id === id ? { ...r, status } : r)));
  }

  const shown = rows.filter((r) => filter === "all" || r.status === filter);

  return (
    <div className="hf-admin">
      <h2>Feedback on the home page</h2>
      <label className="hf-toggle">
        <input type="checkbox" checked={settings.testimonials_enabled === true} onChange={() => toggle("testimonials_enabled")} />
        Show the feedback slider on the home page
      </label>
      <label className="hf-toggle">
        <input type="checkbox" checked={settings.testimonial_form_enabled === true} onChange={() => toggle("testimonial_form_enabled")} />
        Let visitors submit new feedback
      </label>
      {msg && <p className="hf-error">{msg}</p>}

      <div className="hf-tabs">
        {["pending", "approved", "rejected", "all"].map((s) => (
          <button key={s} className={filter === s ? "on" : ""} onClick={() => setFilter(s)}>
            {s[0].toUpperCase() + s.slice(1)} ({s === "all" ? rows.length : rows.filter((r) => r.status === s).length})
          </button>
        ))}
      </div>

      {shown.length === 0 && <p>Nothing here.</p>}
      {shown.map((r) => (
        <article key={r.id} className={`hf-item ${r.status}`}>
          <p>{r.message}</p>
          <small>{r.author_name}{r.relation && `, ${r.relation}`} · {r.rating ?? "–"}★ · {new Date(r.created_at).toLocaleDateString()} · <b>{r.status}</b></small>
          <div>
            {r.status !== "approved" && <button onClick={() => setStatus(r.id, "approved")}>Approve</button>}
            {r.status !== "rejected" && <button onClick={() => setStatus(r.id, "rejected")}>Hide</button>}
            <button onClick={() => remove(r.id)}>Delete</button>
          </div>
        </article>
      ))}

      <h2>Enquiries</h2>
      {enquiries.length === 0 && <p>No enquiries yet.</p>}
      {enquiries.map((q) => (
        <article key={q.id} className={`hf-item ${q.status}`}>
          <p><b>{q.parent_name}</b> — <a href={`mailto:${q.email}`}>{q.email}</a>{q.phone && ` · ${q.phone}`}</p>
          <small>{[q.student_grade, q.subject].filter(Boolean).join(" · ")} · {new Date(q.created_at).toLocaleString()}</small>
          <p>{q.message}</p>
          <select value={q.status} onChange={(e) => setEnquiryStatus(q.id, e.target.value)}>
            <option value="new">New</option><option value="replied">Replied</option><option value="closed">Closed</option>
          </select>
        </article>
      ))}
    </div>
  );
}
