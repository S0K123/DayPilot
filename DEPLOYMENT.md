# DAYPILOT — Public Deployment Guide (Vercel + Render + MongoDB Atlas)

This project has **three deployable runtime services** plus **MongoDB Atlas**:
1. **Frontend (`client/`):** React + Vite SPA deployed on **Vercel** (Free Hobby tier)
2. **Backend API (`server/`):** Node.js + Express deployed on **Render** (Free Web Service)
3. **ML Recommendation Engine (`ml-engine/`):** Python 3.11 + FastAPI + Scikit-learn deployed on **Render** (Free Web Service)
4. **Database:** **MongoDB Atlas** (Free M0 Sandbox cluster)

---

## Step 1: Connect Project Safely to GitHub
Currently, `Daypilot/` is not yet initialized as its own GitHub repository. From `c:\Users\sonik\OneDrive\Desktop\Daypilot`:

```bash
git init
git branch -M main
git status   # Confirm .env, server/.env, client/.env, node_modules/, dist/ are NOT listed
git add .
git commit -m "Prepare DAYPILOT for production deployment"
```

Create a new empty repository on GitHub (e.g. `https://github.com/<your-username>/daypilot.git`), then push:
```bash
git remote add origin https://github.com/<your-username>/daypilot.git
git push -u origin main
```

---

## Step 2: Create Free MongoDB Atlas Database
1. Sign in to **MongoDB Atlas** and create a **Free M0** cluster.
2. Under **Database Access**, create a database user with username & password.
3. Under **Network Access**, allow `0.0.0.0/0` (required for Render dynamic outbound IPs).
4. Copy the driver connection string (`mongodb+srv://<user>:<password>@<cluster>.mongodb.net/daypilot?retryWrites=true&w=majority`).

---

## Step 3: Deploy Backend & ML Service on Render (Free Tier)
You can either use the included **`render.yaml`** Blueprint (Render Dashboard -> **New +** -> **Blueprint**) or create two Web Services manually from your GitHub repo:

### 3A. Deploy `daypilot-ml` (Python / FastAPI) first
- **Root Directory:** `ml-engine`
- **Runtime:** Python 3
- **Build Command:** `pip install -r requirements.txt`
- **Start Command:** `uvicorn main:app --host 0.0.0.0 --port $PORT`
- **Health Check Path:** `/health`
- Once live, copy its public URL (e.g., `https://daypilot-ml.onrender.com`).

### 3B. Deploy `daypilot-api` (Node.js / Express)
- **Root Directory:** `server`
- **Runtime:** Node (`>= 20`)
- **Build Command:** `npm install`
- **Start Command:** `npm start`
- **Health Check Path:** `/api/health`
- **Environment Variables:**
  - `NODE_ENV=production`
  - `ALLOW_IN_MEMORY_FALLBACK=false`
  - `MONGODB_URI=<your-mongodb-atlas-uri>`
  - `JWT_SECRET=<long-random-secret>`
  - `ML_ENGINE_URL=<your-daypilot-ml-url>` (e.g., `https://daypilot-ml.onrender.com`)
  - `ML_TIMEOUT_MS=25000`
  - `GEMINI_API_KEY=<your-google-ai-studio-api-key>`
  - `GEMINI_MODEL=gemini-3.5-flash-lite`
  - `CLIENT_URL=http://localhost:5180` *(update right after Step 4 with your Vercel URL, comma-separated if multiple)*
- Once live, copy its public URL (e.g., `https://daypilot-api.onrender.com`).

---

## Step 4: Deploy Frontend on Vercel (Free Hobby Tier)
1. In **Vercel**, click **Add New Project** and import your GitHub repository.
2. Set **Root Directory** to `client`.
3. **Framework Preset:** Vite (`npm run build`, output directory `dist`).
4. Add **Environment Variable**:
   - `VITE_API_URL=https://daypilot-api.onrender.com` *(your exact Render API URL, no trailing slash)*
5. Deploy! Copy your permanent Vercel URL (e.g., `https://daypilot.vercel.app`).
6. Go back to Render -> `daypilot-api` -> **Environment** -> set `CLIENT_URL=https://daypilot.vercel.app` (or comma-separated with any custom domain) and save so CORS accepts requests from your live Vercel site.

---

## Step 5: Free-Tier Limitations to Keep in Mind
- **Render Free Web Services:** Spin down after 15 minutes of inactivity; the first request after idle takes ~30–50 seconds to wake up. `ML_TIMEOUT_MS=25000` helps `daypilot-api` wait cleanly for `daypilot-ml`, and if `daypilot-ml` is still waking up, Node's built-in TF-IDF fallback keeps Discover functional seamlessly.
- **Render Free Monthly Hours:** 750 free instance-hours/month across web services (2 services running concurrently share/consume hours based on active uptime).
- **MongoDB Atlas M0:** 512 MB free storage (more than enough for thousands of tasks, users, and activities).
- **Gemini Free Tier:** Subject to Google AI Studio RPM/RPD limits; DAYPILOT caches recent prompts (2-min TTL) and applies a 60s cooldown on HTTP `429` with graceful fallback.
- **Vercel Hobby Tier:** Free for personal/academic/non-commercial projects; 100 GB/month bandwidth.
