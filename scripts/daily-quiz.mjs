// Creates one quiz per day. Uses OpenAI if OPENAI_API_KEY is set, otherwise free built-in maths questions.
const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY: KEY, OPENAI_API_KEY } = process.env;
const grade = Number(process.env.QUIZ_GRADE || 3);
const today = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Toronto" }).format(new Date());
const n = (min, max) => min + Math.floor(Math.random() * (max - min + 1));

function builtIn() {
  const a = n(2, 9), b = n(2, 9), c = n(120, 480), d = n(110, 450);
  const list = [
    { topic: "Multiplication", lesson: `Multiplication means equal groups. ${3} groups of 4 is 4 + 4 + 4 = 12.`,
      question: `There are ${a} baskets with ${b} apples in each. How many apples are there?`, answer: `${a * b} apples` },
    { topic: "Division", lesson: "Division shares a total into equal groups. 12 shared by 3 is 4.",
      question: `${a * b} stickers are shared equally by ${a} friends. How many does each friend get?`, answer: `${b} stickers` },
    { topic: "Addition", lesson: "Add the ones, then tens, then hundreds. Regroup when you reach 10.",
      question: `A library has ${c} story books and ${d} science books. How many books is that?`, answer: `${c + d} books` },
    { topic: "Perimeter", lesson: "Perimeter is the distance around a shape. Add all the sides.",
      question: `A rectangle is ${a + 3} cm long and ${b} cm wide. What is its perimeter?`, answer: `${2 * (a + 3 + b)} cm` },
  ];
  return list[Math.floor(Date.parse(today) / 86400000) % list.length];
}

async function fromOpenAI() {
  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: { Authorization: `Bearer ${OPENAI_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model: process.env.OPENAI_MODEL || "gpt-6-luna",
      response_format: { type: "json_object" },
      messages: [{ role: "user", content: `Write one maths or science quiz for a grade ${grade} student for ${today}. Return JSON with string fields topic, lesson (2 short sentences), question, answer. Check the answer is correct. Plain text only.` }],
    }),
  });
  if (!res.ok) throw new Error(`OpenAI ${res.status}: ${await res.text()}`);
  const q = JSON.parse((await res.json()).choices[0].message.content);
  for (const k of ["topic", "lesson", "question", "answer"]) if (!q[k]) throw new Error(`Missing ${k}`);
  return { topic: String(q.topic), lesson: String(q.lesson), question: String(q.question), answer: String(q.answer) };
}

if (!SUPABASE_URL || !KEY) throw new Error("Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY");
if (!OPENAI_API_KEY && grade !== 3) throw new Error("Built-in questions are Grade 3 only. Add OPENAI_API_KEY for other grades.");

let quiz;
try {
  quiz = OPENAI_API_KEY ? await fromOpenAI() : builtIn();
} catch (e) {
  if (grade !== 3) throw e;
  console.warn("OpenAI failed, using a built-in question:", e.message);
  quiz = builtIn();
}

// ignore-duplicates: running twice in a day keeps the first quiz
const save = await fetch(`${SUPABASE_URL}/rest/v1/daily_quiz?on_conflict=quiz_date`, {
  method: "POST",
  headers: { apikey: KEY, ...(KEY.startsWith("sb_") ? {} : { Authorization: `Bearer ${KEY}` }), "Content-Type": "application/json", Prefer: "resolution=ignore-duplicates" },
  body: JSON.stringify({ quiz_date: today, grade, ...quiz }),
});
if (!save.ok) throw new Error(`Supabase ${save.status}: ${await save.text()}`);
console.log(`Quiz ready for ${today} (grade ${grade})`);
