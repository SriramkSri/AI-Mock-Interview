# AI Mock Interview

Practise technical interviews with an AI interviewer. You pick a job role, a technology, your experience level and the number of questions. The AI asks one question at a time, scores each answer out of 10, tells you what was missing and shows the ideal answer. At the end you get a report that you can download as a PDF.

You can type your answers, or speak them in Chrome or Edge.

---

## Quick start (first time)

This takes about 15 minutes. The steps are written for Windows. Mac and Linux notes are included where something differs.

### What you need

| What | Why | Cost |
|---|---|---|
| Node.js 18.17 or newer | Runs the app | Free |
| MySQL 8 | Saves interviews and scores | Free |
| A Gemini API key | The AI that asks and grades the questions | Free |
| Chrome or Edge | Needed only for voice answers | Free |

### Step 1: Install Node.js

1. Go to https://nodejs.org and download the **LTS** version.
2. Run the installer and keep the default options.
3. Open a **new** PowerShell window and check that it worked:
   ```powershell
   node -v
   ```
   You should see a version like `v20.x.x` or newer.

### Step 2: Install MySQL

Pick **one** of these options.

**Option A: MySQL installer (Windows)**
1. Download MySQL Community Server 8 from https://dev.mysql.com/downloads/installer/
2. Run it and choose **Server only**.
3. When it asks for a **root password**, choose one and **write it down**. You need it in Step 5.
4. Keep the other defaults (port `3306`, start MySQL as a Windows service).

Mac users can install it with `brew install mysql` and then run `brew services start mysql`.

**Option B: Docker (if you already have Docker Desktop)**
```powershell
docker run --name mock-mysql -e MYSQL_ROOT_PASSWORD=mypassword -p 3306:3306 -d mysql:8
```
Your root password is then `mypassword`.

You don't need to create any database or tables by hand. The app does that in Step 6.

### Step 3: Get a free Gemini API key

1. Go to https://aistudio.google.com/apikey and sign in with a Google account.
2. Click **Create API key** and copy the key.
3. Keep it private. Don't share it or put it in GitHub.

### Step 4: Download this project

**With Git:**
```powershell
git clone https://github.com/SriramkSri/AI-Mock-Interview.git
cd AI-Mock-Interview
```

**Without Git:** on the GitHub page click **Code > Download ZIP**, unzip it, and open PowerShell inside the unzipped folder.

> **Tip:** if a folder path has spaces, put it in quotes: `cd "D:\My Projects\AI-Mock-Interview"`

### Step 5: Add your settings

1. Install the backend packages and create your settings file:
   ```powershell
   cd backend
   npm install
   Copy-Item .env.example .env
   ```
   On Mac or Linux use `cp .env.example .env` instead of `Copy-Item`.
2. Open `backend\.env` in any text editor (Notepad is fine) and change these two lines:
   ```
   DB_PASSWORD=your_mysql_root_password
   GEMINI_API_KEY=paste-your-gemini-key-here
   ```
   Leave everything else as it is.

### Step 6: Create the database

Still inside the `backend` folder:
```powershell
npm run migrate
```
You should see `Done. Applied 1 migration(s).`

If you see `Access denied for user 'root'`, the password in `.env` is wrong. Fix it and run the command again.

### Step 7: Start the backend

```powershell
npm run dev
```
You should see `API listening on http://localhost:4000`. **Leave this window open.**

### Step 8: Start the frontend

Open a **second** PowerShell window, go to the project folder, then:
```powershell
cd frontend
npm install
npm run dev
```
You should see `Local: http://localhost:5173/`. **Leave this window open too.**

### Step 9: Open the app

Open **http://localhost:5173** in Chrome or Edge, choose your options and click **Start interview**.

### Next time

You only need Steps 7 and 8: start the backend in one window and the frontend in another, then open http://localhost:5173. Make sure MySQL is running.

To stop the app, press `Ctrl + C` in both windows.

---

## Troubleshooting

| What you see | What to do |
|---|---|
| `node` is not recognized | Install Node.js (Step 1), then open a **new** PowerShell window. |
| `Access denied for user 'root'` | `DB_PASSWORD` in `backend\.env` is wrong. |
| `ECONNREFUSED 127.0.0.1:3306` | MySQL is not running. On Windows, open **Services** and start **MySQL80**. With Docker, run `docker start mock-mysql`. |
| "Can't reach the server" in the browser | The backend window (Step 7) is closed or shows an error. |
| "Our AI is busy right now" | The free Gemini tier is busy or you hit its limit. Wait a minute and try again. Adding a free Groq key (see below) gives the app a backup. |
| "No AI provider is configured" | `GEMINI_API_KEY` in `backend\.env` is empty. Restart the backend after you add it. |
| "configuration problem" | The API key or model name is wrong. Check the key in `backend\.env`. |
| `npm run migrate` runs but the page still fails | Open http://localhost:4000/api/health. It should show `{"status":"ok","database":"up"}`. |
| The microphone button is missing | Voice input only works in Chrome and Edge. |

### Optional: a backup AI (recommended)

The free Gemini tier is sometimes busy. Groq is free too and works as a backup:
1. Create a key at https://console.groq.com/keys
2. Add it to `backend\.env`: `GROQ_API_KEY=your-groq-key`
3. Restart the backend.

The app then switches to Groq automatically when Gemini doesn't answer.

---

## How it works

- **Questions load as you go.** The interview starts with 2 questions. After each answer, the backend prepares the next question in the background, so 2 are always ready and "Next question" opens instantly.
- **New interviews avoid repeats.** Before writing questions, the backend looks at the last 60 questions from earlier interviews with the same role and technology, and asks the AI to pick different ones. One or two may still overlap.
- **Focused Java topics.** Besides general `Java`, you can pick `Java - Microservices`, `Java - System Design`, `Java - DSA` or `Java - Multithreading` to practise only that area. DSA questions ask you to explain the approach and its time and space complexity out loud, not to write full code. To add more topics, edit `LANGUAGES` and `TOPIC_GUIDANCE` in `backend/catalog.js`.
- **Two scores per answer.** Each answer gets a **technical** score (is it correct and deep enough?) and a **communication** score (is it clear, direct and well structured?), both 0-10 with fixed rubrics. You also get a remark for each and an ideal answer. The two scores are independent: a wrong answer explained clearly can still score well on communication.
- **Report.** Shows the average technical and communication scores. Strengths are topics averaging 7/10 or more on the technical score. Weak topics average below 5.

- **Fresh start every day.** Interviews from earlier days are deleted automatically, together with their questions and answers. The backend checks when it starts and then every hour, so this works even if the computer was off at midnight. An interview started in the last 2 hours is kept until a later check, so a late-night session isn't lost. To keep your history, set `DAILY_CLEANUP=false` in `backend/.env`. Because old interviews are deleted, the first interview of a new day may repeat questions from earlier days.

### Updating an existing copy

If you downloaded the project before and pull a newer version, run `npm run migrate` again inside `backend`. It only adds what's new, such as the communication score columns, and keeps your old interviews.

## Tech stack

- **Backend:** Node.js 18.17+ / Express 5, MySQL 8 (`mysql2`, plain SQL migrations)
- **Frontend:** React 19 + Vite
- **AI:** provider-agnostic (`backend/services/llm.js`) with automatic failover across Gemini, Groq, OpenRouter and Anthropic
- **Voice:** browser Web Speech API (Chrome / Edge). Other browsers show the text box only.

## Folder structure

```
AI-Mock-Interview/
  README.md
  backend/
    .env.example              # copy to .env and fill in
    server.js                 # starts the HTTP server
    app.js                    # express app, routes, middleware
    config.js                 # env loading
    db.js                     # mysql2 pool
    catalog.js                # roles, languages, experience levels, counts
    errors.js                 # AppError / ProviderError / InvalidOutputError
    migrations/               # 001 database tables, 002 communication score columns
    scripts/migrate.js        # creates the database and applies migrations once each
    middleware/               # rate limiting, error handler
    routes/                   # /api/interviews, /api/health
    services/
      llm.js                  # failover across providers and models
      prompts.js              # system prompt + scoring rubric used by every provider
      llmValidation.js        # JSON extraction, normalization, duplicate checks
      interviewService.js     # DB + AI business logic, lazy question generation
      providers/              # gemini, groq/openrouter, anthropic adapters
    test/                     # unit tests (no API keys needed)
  frontend/
    index.html
    vite.config.js            # proxies /api -> http://localhost:4000
    src/
      App.jsx, api.js, pdf.js, styles.css
      components/             # Setup, Interview, AnswerInput, Report, ...
```

## Database tables

`npm run migrate` creates the `nodejs_practise` database (name set by `DB_NAME`) with three tables:

| Table | What it stores |
|---|---|
| `users` | Optional name and email entered before an interview |
| `interviews` | One row per interview: role, technology, experience, number of questions, status, average technical and communication scores |
| `interview_questions` | One row per question: question, answer, technical score and remark, communication score and remark, ideal answer |

## Useful commands (inside `backend`)

```powershell
npm run migrate   # create the database and tables (safe to run again)
npm test          # unit tests, offline
npm run dev       # API on http://localhost:4000, restarts on code changes
```

Health checks:
- http://localhost:4000/api/health returns `{"status":"ok","database":"up"}`
- http://localhost:4000/api/health/providers shows the configured AI providers and models

## API

| Method | Path | Description |
|---|---|---|
| GET | `/api/meta` | Roles, languages, experience levels, question counts |
| POST | `/api/interviews` | Body `{role, language, experience, numQuestions, name?, email?}`. Creates the interview with its first 2 questions and returns `{id, ...}` |
| GET | `/api/interviews/:id/next` | `{done:false, question:{id, orderNo, topic, question}, progress}` or `{done:true}` |
| POST | `/api/interviews/:id/answer` | Body `{questionId, answer}`. Returns `{score, remark, communicationScore, communicationRemark, idealAnswer, provider, done, progress}` |
| GET | `/api/interviews/:id/report` | Interview, per-question rows, `strengths`, `weakTopics` |
| GET | `/api/health` | DB check |
| GET | `/api/health/providers` | Provider and model order, cooldown status, last error |

Errors are always `{ "error": "<friendly message>", "code": "<CODE>" }`.

## AI settings (`backend/.env`)

- **Provider order:** `LLM_PROVIDER_ORDER=gemini,groq,openrouter,anthropic`. Providers without an API key are skipped.
- **Several models per provider:** `GEMINI_MODEL=gemini-flash-lite-latest,gemini-flash-latest`. If the first model fails or times out, the next one is tried.
- **Failover:** HTTP 429, 408 and 5xx responses, network errors and timeouts (`LLM_TIMEOUT_MS`, default 30 s) move on to the next model or provider.
- **Cooldown:** a 429 response skips that model for `LLM_COOLDOWN_MS` (default 5 minutes). Cooldowns reset when the server restarts.
- **Invalid JSON:** retried once on the same model, then fails over.
- **Other 4xx (400, 401, 403, 404):** no failover. The server logs `NON-RETRYABLE ... Check the API key, model name and request.`
- **All failed:** the user sees "Our AI is busy right now, please try again in a few minutes."

## Rate limiting

Limits are per IP and set in `.env`:
- All `/api` routes: `RATE_LIMIT_MAX` requests per `RATE_LIMIT_WINDOW_MS` (default 300 per 15 minutes).
- AI routes (creating an interview, submitting an answer): `AI_RATE_LIMIT_MAX` per `AI_RATE_LIMIT_WINDOW_MS` (default 15 per minute).

If you deploy behind a reverse proxy, set `TRUST_PROXY=true`.

## Notes

- Voice recognition in Chrome and Edge sends audio to the browser vendor's speech service and needs an internet connection.
- There is no login. Interviews are reachable by URL (`#/report/<id>`), so don't use this as-is for anything sensitive.
- Never commit `backend/.env`. It holds your API key and database password and is already listed in `.gitignore`.
