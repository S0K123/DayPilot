# DAYPILOT ML Recommendation Engine (Python + Scikit-learn)

This module prepares DAYPILOT's future dedicated recommendation microservice using **Python** and **Scikit-learn** (`TfidfVectorizer` + `cosine_similarity`), combining:
- User's custom & suggested interests
- Learning preferences and goals
- Historical category/tag weights from `UserFeedback`
- Time constraints (`availableMinutes`)

## Setup
```bash
cd ml-engine
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
python recommender.py
```
