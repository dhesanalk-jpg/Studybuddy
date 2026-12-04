// Front-end logic: send the form, show the plan and the quiz.
const $ = id => document.getElementById(id);
const form = $("form"), errorBox = $("error"), go = $("go");

function showError(msg) { errorBox.textContent = msg; errorBox.hidden = false; }

// Build elements safely with textContent (never inject raw HTML from the AI).
function el(tag, text, cls) {
  const e = document.createElement(tag);
  if (text != null) e.textContent = text;
  if (cls) e.className = cls;
  return e;
}

form.addEventListener("submit", async e => {
  e.preventDefault();
  errorBox.hidden = true;
  const topic = $("topic").value.trim();
  if (topic.length < 2) { showError("Please type a topic (at least 2 letters)."); $("topic").focus(); return; }

  go.disabled = true;
  $("loading").hidden = false;
  $("result").hidden = true;
  try {
    const res = await fetch("/api/plan", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ topic, level: $("level").value, days: Number($("days").value) })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Something went wrong.");
    render(data);
  } catch (err) {
    showError(err.message === "Failed to fetch" ? "Can't reach the server. Check your internet and try again." : err.message);
  } finally {
    go.disabled = false;
    $("loading").hidden = true;
  }
});

function render(data) {
  $("summary").textContent = data.summary || "";
  const plan = $("plan");
  plan.replaceChildren();
  for (const d of data.plan) {
    const li = el("li");
    li.append(el("strong", `Day ${d.day}: ${d.focus}`));
    const ul = el("ul");
    for (const t of d.tasks || []) ul.append(el("li", t));
    li.append(ul);
    plan.append(li);
  }

  const quiz = $("quiz");
  quiz.replaceChildren();
  let answered = 0, correct = 0;
  const total = data.quiz.length;
  $("score").textContent = "";
  data.quiz.forEach((q, qi) => {
    const box = el("div", null, "q");
    box.append(el("p", `${qi + 1}. ${q.question}`));
    const buttons = q.options.map((opt, oi) => {
      const b = el("button", opt, "opt");
      b.type = "button";
      b.addEventListener("click", () => {
        buttons.forEach(x => x.disabled = true);
        buttons[q.answer].classList.add("right");
        if (oi === q.answer) correct++; else b.classList.add("wrong");
        if (q.explain) box.append(el("p", (oi === q.answer ? "✅ " : "❌ ") + q.explain, "explain"));
        answered++;
        if (answered === total) $("score").textContent = `You got ${correct} out of ${total}! ${correct === total ? "🎉" : "Review the ones you missed."}`;
      });
      box.append(b);
      return b;
    });
    quiz.append(box);
  });

  $("result").hidden = false;
  $("result").scrollIntoView({ behavior: "smooth" });
}
