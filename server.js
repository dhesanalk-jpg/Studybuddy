// Study Buddy server
// - Serves the web page from /public
// - POST /api/plan  -> makes a study plan + quiz for a topic
//   Uses Google's Gemini AI if GEMINI_API_KEY is set, otherwise a built-in sample.
// No extra packages needed: just Node.js 18 or newer.

const http = require("http");
const fs = require("fs");
const path = require("path");

const PORT = process.env.PORT || 8080;               // Cloud Run sets PORT for us
const API_KEY = process.env.GEMINI_API_KEY || "";      // keep the key on the server, never in the page
const MODEL = process.env.GEMINI_MODEL || "gemini-flash-latest";

const PUBLIC_DIR = path.join(__dirname, "public");
const TYPES = { ".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "text/javascript", ".svg": "image/svg+xml" };

// ---------- helpers ----------
function sendJson(res, status, data) {
  res.writeHead(status, { "Content-Type": "application/json" });
  res.end(JSON.stringify(data));
}

function readBody(req, limit = 10_000) {
  return new Promise((resolve, reject) => {
    let body = "";
    req.on("data", chunk => {
      body += chunk;
      if (body.length > limit) { reject(new Error("too_large")); req.destroy(); }
    });
    req.on("end", () => resolve(body));
    req.on("error", reject);
  });
}

// Check what the user sent. Returns { error } or { topic, level, days }.
function validate(input) {
  const topic = String(input.topic || "").trim();
  const level = String(input.level || "beginner");
  const days = Number(input.days || 3);
  if (topic.length < 2) return { error: "Please type a topic (at least 2 letters)." };
  if (topic.length > 80) return { error: "Please keep the topic under 80 characters." };
  if (!["beginner", "intermediate", "advanced"].includes(level)) return { error: "Pick a valid level." };
  if (!Number.isInteger(days) || days < 1 || days > 7) return { error: "Days must be between 1 and 7." };
  return { topic, level, days };
}

// ---------- the AI part ----------
async function planWithGemini({ topic, level, days }) {
  const prompt = `You are a friendly study coach for students.
Make a ${days}-day study plan for a ${level} learner on the topic: "${topic}".
Then write a 5-question multiple-choice quiz on the topic.
Reply ONLY with JSON in exactly this shape:
{"summary": "one encouraging sentence",
 "plan": [{"day": 1, "focus": "short title", "tasks": ["task", "task", "task"]}],
 "quiz": [{"question": "...", "options": ["A", "B", "C", "D"], "answer": 0, "explain": "one short sentence"}]}
"answer" is the index (0-3) of the correct option. Keep language simple.`;

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 25_000);
  try {
    const r = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": API_KEY },
      body: JSON.stringify({
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        generationConfig: { responseMimeType: "application/json", temperature: 0.7 }
      }),
      signal: controller.signal
    });
    if (!r.ok) throw new Error(`Gemini HTTP ${r.status}: ${(await r.text()).slice(0, 200)}`);
    const data = await r.json();
    const text = data?.candidates?.[0]?.content?.parts?.map(p => p.text || "").join("") || "";
    return checkShape(JSON.parse(text));
  } finally {
    clearTimeout(timer);
  }
}

// Make sure the AI's answer has the parts the page needs.
function checkShape(out) {
  if (!out || !Array.isArray(out.plan) || !Array.isArray(out.quiz)) throw new Error("Bad AI response shape");
  out.quiz = out.quiz.filter(q =>
    q && q.question && Array.isArray(q.options) && q.options.length >= 2 &&
    Number.isInteger(q.answer) && q.answer >= 0 && q.answer < q.options.length);
  if (out.quiz.length === 0) throw new Error("AI returned no usable quiz");
  return out;
}

// Works with no API key, so the app never breaks.
function samplePlan({ topic, level, days }) {
  const steps = [
    ["Get the big picture", [`Read a short overview of ${topic}`, "Write down 5 key words you don't know", "Look up each key word"]],
    ["Core ideas", [`List the 3 most important ideas in ${topic}`, "Explain each one out loud in your own words", "Make one flashcard per idea"]],
    ["Practise", ["Solve or answer 5 practice questions", "Mark what you got wrong", "Re-read only the parts you missed"]],
    ["Connect it", [`Find one real-life example of ${topic}`, "Draw a simple mind map", "Teach it to a friend in 2 minutes"]],
    ["Go deeper", ["Pick your weakest sub-topic", "Watch or read one more source on it", "Write a 5-line summary"]],
    ["Mixed revision", ["Shuffle all your flashcards", "Do a 15-minute timed self-test", "Fix your notes where you were unsure"]],
    ["Final check", ["Take the quiz below again", "Review all mistakes from this week", "Rest well — sleep helps memory"]]
  ];
  return {
    summary: `Here's a ${days}-day ${level} plan for ${topic}. (Sample mode: add a Gemini API key for a plan written just for your topic.)`,
    plan: steps.slice(0, days).map(([focus, tasks], i) => ({ day: i + 1, focus, tasks })),
    quiz: [
      { question: "What is the best first step when learning a new topic?", options: ["Memorise every detail", "Get a big-picture overview", "Skip to the hardest part", "Only watch videos"], answer: 1, explain: "An overview gives you a map before the details." },
      { question: "Which study method helps memory most?", options: ["Re-reading notes many times", "Highlighting everything", "Testing yourself", "Studying all night"], answer: 2, explain: "Self-testing (active recall) is one of the strongest methods." },
      { question: "How long is one classic Pomodoro study block?", options: ["5 minutes", "25 minutes", "90 minutes", "3 hours"], answer: 1, explain: "25 minutes of focus, then a 5-minute break." },
      { question: "Why explain a topic out loud?", options: ["It finds gaps in your understanding", "It's faster than reading", "It replaces practice", "It isn't useful"], answer: 0, explain: "If you can't explain it simply, you've found what to review." },
      { question: "What helps your brain store what you studied?", options: ["Skipping sleep", "Good sleep", "More caffeine", "Multitasking"], answer: 1, explain: "Sleep strengthens new memories." }
    ],
    source: "sample"
  };
}

// ---------- routes ----------
async function handlePlan(req, res) {
  let input;
  try { input = JSON.parse(await readBody(req) || "{}"); }
  catch { return sendJson(res, 400, { error: "Couldn't read your request." }); }

  const v = validate(input);
  if (v.error) return sendJson(res, 400, { error: v.error });

  if (!API_KEY) return sendJson(res, 200, samplePlan(v));
  try {
    const result = await planWithGemini(v);
    return sendJson(res, 200, { ...result, source: "gemini" });
  } catch (err) {
    console.error("Gemini failed, using sample:", err.message);
    const fallback = samplePlan(v);
    fallback.summary = `The AI is busy right now, so here's a general plan for ${v.topic}. Try again in a minute.`;
    return sendJson(res, 200, fallback);
  }
}

function serveStatic(req, res) {
  const urlPath = decodeURIComponent(req.url.split("?")[0]);
  const file = path.normalize(path.join(PUBLIC_DIR, urlPath === "/" ? "index.html" : urlPath));
  if (!file.startsWith(PUBLIC_DIR)) { res.writeHead(403); return res.end("Forbidden"); }
  fs.readFile(file, (err, content) => {
    if (err) { res.writeHead(404, { "Content-Type": "text/plain" }); return res.end("Not found"); }
    res.writeHead(200, { "Content-Type": TYPES[path.extname(file)] || "application/octet-stream" });
    res.end(content);
  });
}

const server = http.createServer(async (req, res) => {
  try {
    if (req.method === "POST" && req.url === "/api/plan") return await handlePlan(req, res);
    if (req.method === "GET" && req.url === "/healthz") return sendJson(res, 200, { ok: true, ai: Boolean(API_KEY) });
    if (req.method === "GET") return serveStatic(req, res);
    res.writeHead(405); res.end("Method not allowed");
  } catch (err) {
    console.error(err);
    if (!res.headersSent) sendJson(res, 500, { error: "Something went wrong. Please try again." });
  }
});

server.listen(PORT, () => console.log(`Study Buddy running on http://localhost:${PORT} (AI: ${API_KEY ? MODEL : "off, sample mode"})`));
