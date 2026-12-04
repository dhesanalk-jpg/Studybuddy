# 📚 Study Buddy

Type any topic. Study Buddy gives you a **day-by-day study plan** and a **5-question quiz** you can answer right on the page.
It uses Google's **Gemini** AI when an API key is set, and falls back to a built-in sample plan when it isn't, so it always works.

![Home](screenshots/home.png)

## Features
- AI-generated study plan (1–7 days, beginner / intermediate / advanced)
- Interactive multiple-choice quiz with instant feedback and a score
- Works on phone and desktop
- Input checks and friendly error messages
- The API key stays on the server and is never sent to the browser
- Falls back to a sample plan if the AI is unavailable
- No extra packages: plain Node.js, ready for Google Cloud Run

## How it works
```
Browser (public/index.html + app.js)
   │  POST /api/plan  {topic, level, days}
   ▼
Node server (server.js) ── checks input ──► Gemini API (if GEMINI_API_KEY is set)
   │                                         │
   └──────────── JSON plan + quiz ◄──────────┘  (or sample plan if no key / error)
```

| File | What it does |
|---|---|
| `server.js` | Web server, input checks, Gemini call, sample fallback |
| `public/index.html` | The page |
| `public/style.css` | The look |
| `public/app.js` | Sends the form, shows the plan and quiz |
| `Dockerfile` | How Google Cloud packages the app |

## Run it on Windows
1. Install Node.js (one time): `winget install OpenJS.NodeJS.LTS`, then close and reopen PowerShell.
2. Get the code:
   ```powershell
   git clone https://github.com/dhesanalk-jpg/Studybuddy.git
   cd Studybuddy
   ```
3. (Optional) Turn on the AI. Get a free key at https://aistudio.google.com/apikey, then:
   ```powershell
   $env:GEMINI_API_KEY = "paste-your-key-here"
   ```
4. Start it:
   ```powershell
   node server.js
   ```
5. Open http://localhost:8080 in your browser. Press `Ctrl + C` in PowerShell to stop.

## Deploy to Google Cloud Run
Needs a Google Cloud project with billing on, and the Cloud Run, Cloud Build and Artifact Registry APIs enabled.
```powershell
gcloud run deploy study-buddy --source . --region asia-south1 --allow-unauthenticated --set-env-vars GEMINI_API_KEY=paste-your-key-here
```
At the end it prints a Service URL like `https://study-buddy-xxxx.a.run.app`.

## API
`POST /api/plan` with `{"topic": "Photosynthesis", "level": "beginner", "days": 3}` returns
`{"summary": "...", "plan": [{"day": 1, "focus": "...", "tasks": ["..."]}], "quiz": [{"question": "...", "options": ["..."], "answer": 1, "explain": "..."}], "source": "gemini" | "sample"}`

`GET /healthz` returns `{"ok": true, "ai": true|false}`.

## Screenshots
| Result | Phone |
|---|---|
| ![Result](screenshots/result.png) | ![Phone](screenshots/phone.png) |
