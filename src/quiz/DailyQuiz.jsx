import { useEffect, useState } from "react";
import "./quiz.css";

export default function DailyQuiz({ supabase }) {
  const [quiz, setQuiz] = useState(null);
  const [show, setShow] = useState(false);

  useEffect(() => {
    if (!supabase) return;
    supabase.from("daily_quiz").select("*").order("quiz_date", { ascending: false }).limit(1)
      .then(({ data }) => setQuiz(data?.[0] ?? null));
  }, [supabase]);

  if (!quiz) return null;
  return (
    <section className="dq" id="daily-quiz" onContextMenu={(e) => e.preventDefault()}>
      <header className="dq-head">
        <span className="dq-badge">Grade {quiz.grade}</span>
        <h2>Today’s quiz</h2>
        <p>{quiz.topic}, {new Date(quiz.quiz_date + "T12:00").toLocaleDateString("en-CA", { month: "long", day: "numeric" })}</p>
      </header>
      <div className="dq-grid">
        <div className="dq-card dq-learn">
          <h3>💡 Learn it</h3>
          <p>{quiz.lesson}</p>
        </div>
        <div className="dq-card">
          <h3>✏️ Try it</h3>
          <p className="dq-q">{quiz.question}</p>
          <button type="button" onClick={() => setShow(!show)} aria-expanded={show}>{show ? "Hide answer" : "Show answer"}</button>
          {show && <p className="dq-a">{quiz.answer}</p>}
        </div>
      </div>
      <a className="dq-join" href="#/register">Register for classes and feedback</a>
    </section>
  );
}
