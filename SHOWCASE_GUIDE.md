# DAYPILOT — College Project Showcase Demonstration Guide

## 1. Elevator Pitch: What DAYPILOT Does & The Problem It Solves

**Tagline:** *Your Day, Your Possibilities.*

Students and young adults (16–25) juggle classes, deadlines, and personal goals—yet spare 20–45 minute gaps between commitments are routinely lost to indecision or scrolling. **DAYPILOT** solves this by unifying:
- **Deterministic daily planning** (so schedules stay realistic and conflict-free),
- **Scikit-learn TF-IDF machine learning** (to match spare minutes to a curated 106-activity library), and
- **Google Gemini AI** (for natural-language planning and limitless open-ended topic discovery).

---

## 2. How the Three Core Modules Work

1. **PLAN:** Users manage tasks with priorities, deadlines, durations, and AI-generated subtasks. A deterministic free-slot engine prevents overlapping blocks. Users can also type natural-language requests like *"I have two hours free today. I want to study AI, exercise and read."* — Gemini parses the intent, the deterministic scheduler allocates real open windows, and the user reviews and approves slots before applying.
2. **DISCOVER:** Users choose how much time they have (`15m`–`2h`), preferred duration, difficulty, and category. The Python FastAPI engine computes **TF-IDF + cosine similarity** over 106+ activities and displays exact relevance scores (`%`) and explanations. Users can also search any open-ended topic (e.g., *"I want to explore quantum computing."*) to receive **Gemini Discovery** cards—which are automatically tagged and saved into the activity pool for future ML matching.
3. **EXPLORE:** Provides 7 discovery tabs (*Discover Something New*, *Trending Topics*, *Learn Something New*, *Creative Challenges*, *Technology Discovery*, *Hobby Discovery*, *Personal Development*) plus Saved & Completed views, custom exploration ideas, related topic tags, and external learning resources.

---

## 3. Where AI, Machine Learning, and Personalisation Are Used

- **Where Machine Learning is used (Python + FastAPI + Scikit-learn):**
  - `ml-engine/recommender.py` runs `TfidfVectorizer` and `cosine_similarity` over activity titles, descriptions, categories, and interest tags against the user's dynamic preference vector.
- **Where Generative AI is used (Google Gemini via Express backend):**
  - Natural-language plan parsing (`POST /api/tasks/nl-plan`)
  - Subtask breakdown (`POST /api/tasks/:id/breakdown`)
  - Open-ended topic discovery (`generateOpenEndedDiscover`) and Explore curiosity sparks (`POST /api/explore/spark`)
- **How Adaptive Personalisation works:**
  - Every Like (`+0.25`), Save (`+0.20`), Schedule (`+0.30`), Complete (`+0.40`), Category Explore (`+0.05`), Dislike (`-0.35`), and custom interest updates weights stored in MongoDB (`Users`, `UserPreferences`, `UserFeedback`), immediately shifting future Scikit-learn rankings.

---

## 4. Live 5-Minute Showcase Demo Script

1. **Landing Page (`/`):** Highlight the SaaS design, *"Your Day, Your Possibilities."* tagline, and click **Get Started** (to show onboarding) or **Launch Live Demo** (for pre-populated showcase data).
2. **Onboarding / Profile:** Show predefined interests + enter a **custom interest** (e.g., *"Bio-Inspired Robotics"* or *"Astrophotography"*), proving users are not boxed into fixed tags.
3. **Dashboard:** Point out the Task Progress ring, Available Free Time, Today's Daily Overview, and Quick Actions.
4. **PLAN:**
   - Type `"I have two hours free today. I want to study AI, exercise and read."` and click **Plan with Gemini**.
   - Show the **Review Before Applying** preview drawer with conflict-free time slots, toggle one, and click **Approve & Apply Selected Slots**.
5. **DISCOVER:**
   - Show **`FastAPI Scikit-learn TF-IDF Active · 106 Activities`** badge, relevance percentages, and explanations.
   - Search `"I want to explore quantum computing."` -> show **`ML Ranked`** dataset matches alongside **`Gemini Discovery`** contextual cards.
   - Click **Dislike** on one card and **Like** on another -> click **Refresh ML** to show the disliked item disappears and weights adapt in **Profile**.
6. **EXPLORE:** Switch across *Trending Topics* and *Creative Challenges*, click **Save** and **Complete**, and add a custom exploration idea.
7. **Profile & Settings:** Show the updated **Adaptive Interest Weights**, **Recent Feedback Signals**, and **Recommendation History**.
