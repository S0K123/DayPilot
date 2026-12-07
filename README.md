# DAYPILOT — Your Day, Your Possibilities.

> **An AI- and ML-Powered Everyday Planning, Discovery, and Exploration Assistant for Students and Young Adults (Ages 16–25).**

---

## 1. Project Overview

DAYPILOT combines deterministic daily planning, content-based machine learning activity recommendations (Python + Scikit-learn + FastAPI), and Gemini-assisted natural-language discovery in a responsive SaaS web application. Rather than separating productivity tools from leisure and curiosity, DAYPILOT connects task scheduling directly to meaningful time-matched activities and adapts to user feedback over time.

---

## 2. Problem Statement

Students and young adults aged 16–25 frequently struggle with two connected challenges:
1. **Unstructured time between obligations:** Short 15–60 minute gaps between classes, study blocks, and part-time work often turn into passive doomscrolling instead of restorative or skill-building activities.
2. **Rigid, one-size-fits-all planners:** Traditional to-do apps track deadlines without helping users decide *when* to work or *what* to explore next based on their energy, real available minutes, and evolving interests.

---

## 3. Objectives

1. **Plan Everyday Activities:** Provide full task management, conflict-free daily time-blocking, and natural-language schedule suggestions where the user remains in full control.
2. **Discover Meaningful Activities:** Recommend realistic activities tailored to exact available time (`15m`–`2h`), difficulty, interests, and past feedback using TF-IDF + cosine similarity.
3. **Explore Limitless Topics:** Enable open-ended curiosity beyond fixed datasets through creative challenges, learning resources, custom exploration ideas, and Gemini AI discovery.
4. **Adapt Transparently:** Learn from user likes, dislikes, saves, completions, repeated category exploration, and custom interests with visible weight adjustments.

---

## 4. Core Features

- **Landing Page & Instant Demo:** Branded hero with tagline *"Your Day, Your Possibilities."*, PLAN/DISCOVER/EXPLORE overview, 3-step How It Works, Benefits, account registration, and 1-click Demo Workspace.
- **Interactive 3-Step Onboarding:** Captures name, age, persona, predefined + completely custom interests, preferred categories, learning style, daily free-time budget, preferred session duration, active schedule window, and custom goals.
- **Dashboard:** Personalized greeting, live date, Quick Actions strip, Task Progress ring, Planned Today, Available Free Time, Momentum Streak, Daily Overview timeline, Priority Queue, Recommended Activities, and Interest Pulse.
- **PLAN Module:** Full task CRUD, priorities (`high`/`medium`/`low`), deadlines, duration estimates, AI subtask breakdowns, status/priority filters, conflict-checked daily timeline, open-slot finder, and **Gemini Natural-Language Planning** with preview-and-approve controls.
- **DISCOVER Module:** 106-activity curated dataset across 10 categories ranked via **FastAPI + Scikit-learn TF-IDF**, displaying relevance percentage, cosine similarity explanation, open-ended topic search, and **Gemini Contextual Discovery** that converts new suggestions into tagged activities.
- **EXPLORE Module:** 7 discovery views (*Discover Something New*, *Trending Topics*, *Learn Something New*, *Creative Challenges*, *Technology Discovery*, *Hobby Discovery*, *Personal Development*), Saved & Completed tabs, custom exploration ideas, related topic pills, and learning resource links.
- **Profile, Settings & Adaptive Personalisation:** Add/remove custom interests, edit free-time/duration/learning settings, inspect `RecommendationHistory` and `UserFeedback` logs, and view live category weights.

---

## 5. Technology Stack

| Layer | Technology |
|---|---|
| **Frontend** | React 19, Vite 7, Tailwind CSS 3, Lucide React |
| **Backend API** | Node.js, Express 4, JWT (`jsonwebtoken`), `bcryptjs`, Helmet, CORS |
| **Database** | MongoDB + Mongoose ODM (`mongodb-memory-server` dev fallback) |
| **ML Engine** | Python 3.11, FastAPI, Uvicorn, Scikit-learn (`TfidfVectorizer`, `cosine_similarity`), Pydantic |
| **Generative AI** | Google Gemini API (`@google/genai`, `gemini-3.5-flash-lite`) — strictly server-side |

---

## 6. System Architecture

```
┌──────────────────────────────────────────────────────────────────────┐
│                     React + Vite + Tailwind Client                   │
│                     http://localhost:5180 (Proxies /api -> :5050)    │
│  Landing · Onboarding · Dashboard · PLAN · DISCOVER · EXPLORE        │
└─────────────────────────────────┬────────────────────────────────────┘
                                  │ REST JSON + Bearer JWT
┌─────────────────────────────────▼────────────────────────────────────┐
│                       Node.js + Express API                          │
│                       http://localhost:5050                          │
│  • Auth, Tasks, Activities, Discover, Explore, Profile, Feedback     │
│  • Deterministic Conflict-Free Scheduler (scheduler.js)              │
│  • Gemini AI Service (server-side .env key + structured JSON)        │
├─────────────────────────────────┬────────────────────────────────────┤
│       Mongoose ODM              │       HTTP JSON (/recommend)       │
▼                                 ▼                                    │
┌───────────────────────────┐   ┌──────────────────────────────────────┐
│         MongoDB           │   │     FastAPI + Scikit-learn Engine    │
│  Users · UserPreferences  │   │        http://127.0.0.1:8011         │
│  Tasks · Activities       │   │  • TF-IDF Vectorisation              │
│  RecommendationHistory    │   │  • Cosine Similarity & Ranking       │
│  UserFeedback             │   │  • Duration/Category/Dislike Filters │
└───────────────────────────┘   └──────────────────────────────────────┘
```

---

## 7. Database Structure (MongoDB / Mongoose)

1. **`users`** (`server/src/models/User.js`): Account credentials (`passwordHash`), `age`, `persona`, `onboardingCompleted`, embedded `preferences`, `categoryWeights`, `tagWeights`, `exploredCategoryCounts`, `likedActivityIds`, `dislikedActivityIds`, `savedActivityIds`, `completedActivityIds`, `streakDays`.
2. **`userpreferences`** (`server/src/models/UserPreferences.js`): Normalized preference store synced with `User` (`interests`, `preferredCategories`, `learningPreferences`, `availableFreeTimeMinutes`, `preferredActivityDuration`, `dailyStartTime`, `dailyEndTime`, `focusStyle`, `goals`).
3. **`tasks`** (`server/src/models/Task.js`): `userId`, `title`, `notes`, `category`, `priority`, `status` (`todo` | `in_progress` | `completed`), `estimatedMinutes`, `dueDate`, `scheduledDate`, `startTime`, `endTime`, `source`, `subtasks`, `completedAt`.
4. **`activities`** (`server/src/models/Activity.js`): 106 curated activities + user/Gemini-generated tagged items (`activityCode`, `title`, `summary`, `category`, `type`, `durationMinutes`, `difficulty`, `energy`, `tags`, `steps`, `outcome`, `resources`, `trending`, `isAiGenerated`).
5. **`recommendationhistories`** (`server/src/models/RecommendationHistory.js`): Logs each recommendation batch (`contextType`, `availableMinutes`, `requestedCategory`, `aiMode`, `items`).
6. **`userfeedbacks`** (`server/src/models/UserFeedback.js`): Logs every `like`, `dislike`, `save`, `dismiss`, `schedule`, `complete`, and `explore` action with its weight `delta`.

---

## 8. API Documentation

| Endpoint Group | Key Routes | Description |
|---|---|---|
| **Health** | `GET /api/health` | Reports API, MongoDB mode, Gemini status, and FastAPI ML status |
| **Auth** | `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/demo`, `GET /api/auth/me` | JWT authentication and 1-click showcase demo login |
| **Tasks & Plan** | `GET /api/tasks`, `POST /api/tasks`, `PATCH /api/tasks/:id`, `DELETE /api/tasks/:id` | Full task CRUD with `409` time-conflict validation |
| **Scheduling & NL** | `POST /api/tasks/ai-suggest`, `POST /api/tasks/nl-plan`, `POST /api/tasks/apply-schedule`, `POST /api/tasks/:id/breakdown` | Deterministic open-slot scheduling, NL plan parsing, and subtasks |
| **Activities** | `GET /api/activities` | Browse/filter full 106+ activity catalog |
| **Discover & History** | `POST /api/discover/recommendations`, `POST /api/discover/schedule`, `GET /api/recommendations/history` | FastAPI ML ranking + Gemini open-ended discovery + 1-click scheduling |
| **Explore** | `GET /api/explore`, `POST /api/explore/custom`, `POST /api/explore/spark` | 7 curated views, custom ideas, and Gemini curiosity sparks |
| **Profile & Feedback** | `GET /api/preferences`, `PATCH /api/preferences`, `POST /api/preferences/onboarding`, `POST/DELETE /api/preferences/interests`, `POST /api/preferences/feedback`, `POST /api/preferences/reset-weights` | Onboarding, custom interests, settings, and adaptive weight updates |

---

## 9. ML Recommendation Methodology (TF-IDF & Cosine Similarity)

DAYPILOT implements a **content-based filtering pipeline** in `ml-engine/recommender.py`:

1. **Candidate Filtering:** Filters out disliked/dismissed activities, activities exceeding `availableMinutes`, and non-matching `category` or `difficulty` filters.
2. **Document Representation:** Each activity is encoded into a weighted text document emphasizing `title` (2x), `category` (2x), `tags` (2x), and `summary` (1x).
3. **User Preference Representation:** A dynamic query document combines the user's custom and predefined `interests`, `preferredCategories`, `learningPreferences`, `goals`, positively weighted tags (`>= 1.15`), recent positive feedback terms, and any active `searchQuery`.
4. **TF-IDF Vectorisation:** `TfidfVectorizer(stop_words="english", ngram_range=(1, 2))` converts the user vector and all filtered activity documents into Term Frequency–Inverse Document Frequency vectors, down-weighting common words and highlighting distinctive topics (e.g., `quantum`, `scikit-learn`, `lofi`).
5. **Cosine Similarity & Hybrid Ranking:** `cosine_similarity` measures the angular similarity between the user vector and each activity vector, combined transparently with `categoryWeights`, `tagWeights`, `exploredCategoryCounts`, and duration proximity to produce a `relevanceScore` (`%`) and human-readable explanation.

---

## 10. Gemini AI Integration

- **Server-Side Security:** Accessed exclusively in `server/src/services/geminiService.js` via `@google/genai` using `process.env.GEMINI_API_KEY`—never bundled or exposed in React client code.
- **Structured JSON Outputs & Validation:** Requests `responseMimeType: "application/json"`, validates categories/durations/time-slots against deterministic rules, and falls back gracefully to deterministic/contextual logic when `GEMINI_API_KEY` is unset or an API call fails.
- **Use Cases:** Natural-language day planning (`nl-plan`), backlog prioritization hints (`ai-suggest`), task step breakdowns (`breakdown`), open-ended topic discovery (`generateOpenEndedDiscover`), and Explore curiosity sparks (`generateExploreSpark`).

---

## 11. Adaptive Personalisation

Every interaction updates the user's MongoDB profile weights (clamped between `0.30` and `3.00`):
- **Like:** `+0.25` category weight, `+0.20` tag weights
- **Save:** `+0.20` category weight, `+0.16` tag weights, toggles `savedActivityIds`
- **Schedule:** `+0.30` category weight, `+0.25` tag weights
- **Complete:** `+0.40` category weight, `+0.32` tag weights, adds to `completedActivityIds`
- **Dislike / Dismiss:** `-0.35` category weight, `-0.28` tag weights, excludes item from future ML results
- **Repeated Category Exploration:** `+0.05` category weight & increments `exploredCategoryCounts`

---

## 12. Installation, Environment Variables & Startup

### Prerequisites
- Node.js `>= 20` (tested on `v24.13.0`)
- Python `>= 3.10` (tested on `3.11.9`) with `scikit-learn`, `fastapi`, `uvicorn`, `pydantic`
- MongoDB (local or Atlas; optional for demos due to `ALLOW_IN_MEMORY_FALLBACK=true`)

### Installation
```bash
npm install
npm run install:all
python -m pip install -r ml-engine/requirements.txt
```

### Environment Variables (`server/.env`)
Copy `.env.example` to `server/.env`:
```env
PORT=5050
CLIENT_URL=http://localhost:5180
MONGODB_URI=mongodb://127.0.0.1:27017/daypilot
ALLOW_IN_MEMORY_FALLBACK=true
JWT_SECRET=change-this-secret
ML_ENGINE_URL=http://127.0.0.1:8011
GEMINI_API_KEY=
GEMINI_MODEL=gemini-3.5-flash-lite
```

### Startup Commands
Run all three services (**Express API** `:5050`, **FastAPI ML Engine** `:8011`, and **Vite React Client** `:5180`) concurrently:
```bash
npm run dev
```
Or run individually:
```bash
npm run dev:server   # Express API on http://localhost:5050
npm run dev:ml       # FastAPI ML Engine on http://127.0.0.1:8011
npm run dev:client   # React UI on http://localhost:5180
```

---

## 13. Testing Results

- **Python ML Engine Tests (`python -m unittest discover -s ml-engine -p "test_*.py" -v`):** `3/3 passed` (`0.021s`) — multi-profile divergence, duration/difficulty filters, dislike exclusion & search boost.
- **Node.js API & Scheduler Tests (`npm test --prefix server`):** `10/10 passed` (`10.0s`) — scheduler unit tests, `409` conflict validation, onboarding, custom interests, 106-activity dataset check, NL planning, multi-profile ML ranking, open-ended discovery, and adaptive feedback.
- **Production Frontend Build (`npm run build --prefix client`):** Succeeded (`vite v7.3.8`, `1605` modules, `7.52s`).
- **16-Step Live End-to-End User Journey Verification:** Verified live against `http://localhost:5173` (Vite proxy -> Express `:5000` -> MongoDB -> FastAPI `:8001` `fastapi-sklearn-tfidf`), confirming onboarding, custom interest `"Bio-Inspired Robotics"`, NL/backlog scheduling, quantum/robotics open-ended discovery, saving/completing, dislike exclusion, and live rank updates.

---

## 14. Limitations & Future Improvements

- **Local Persistence Fallback:** Without a running `mongod` or MongoDB Atlas `MONGODB_URI`, the development fallback uses `mongodb-memory-server` (data resets when the server restarts). Set `MONGODB_URI` to a persistent MongoDB cluster for production/multi-day persistence.
- **Gemini Key Optionality:** When `GEMINI_API_KEY` is blank, the backend uses deterministic smart fallbacks so demos never fail; setting a valid key enables full live LLM generation.
- **Future Enhancements:** Calendar `.ics` export / Google Calendar two-way sync, collaborative study-group challenges, and hybrid collaborative + TF-IDF filtering as user counts scale.
