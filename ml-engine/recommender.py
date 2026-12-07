"""
DAYPILOT Content-Based Recommendation Engine (Python + Scikit-learn)

Uses TF-IDF vectorisation and cosine similarity to rank activities against
a user's custom interests, preferred categories, learning preferences,
adaptive feedback weights, and optional natural-language search query.
"""

from typing import List, Dict, Any, Optional
import re
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity


def _normalize_text(text: str) -> str:
    return re.sub(r"[^a-z0-9\s+#]", " ", str(text or "").lower()).strip()


def build_activity_document(act: Dict[str, Any]) -> str:
    title = _normalize_text(act.get("title", ""))
    summary = _normalize_text(act.get("summary", ""))
    category = _normalize_text(str(act.get("category", "")).replace("_", " "))
    tags = " ".join(_normalize_text(t) for t in act.get("tags", []))
    # Emphasize title, category, and tags in TF-IDF weighting
    return f"{title} {title} {category} {category} {tags} {tags} {summary}".strip()


def build_user_query_document(
    user_profile: Dict[str, Any],
    search_query: str = "",
) -> str:
    interests = [_normalize_text(i) for i in user_profile.get("interests", [])]
    categories = [
        _normalize_text(str(c).replace("_", " "))
        for c in user_profile.get("preferredCategories", [])
    ]
    learning_prefs = [_normalize_text(lp) for lp in user_profile.get("learningPreferences", [])]
    goals = [_normalize_text(g) for g in user_profile.get("goals", [])]
    liked_signals = [_normalize_text(s) for s in user_profile.get("likedSignals", [])]
    completed_signals = [_normalize_text(s) for s in user_profile.get("completedSignals", [])]
    fallback_signals = (
        [] if (liked_signals or completed_signals) else [_normalize_text(s) for s in user_profile.get("positiveSignals", [])]
    )

    tag_weights: Dict[str, float] = user_profile.get("tagWeights", {}) or {}
    boosted_tags = [
        _normalize_text(tag)
        for tag, weight in tag_weights.items()
        if float(weight) >= 1.15
    ]

    parts = []
    if search_query:
        cleaned_q = re.sub(
            r"^(i want to|i would like to|help me|explore|learn about|discover|find)\s+",
            "",
            _normalize_text(search_query),
        ).strip()
        q = cleaned_q or _normalize_text(search_query)
        parts.extend([q] * 8)
        # Keep light profile context so search intent dominates ranking
        parts.extend(interests)
        parts.extend(categories)
    else:
        parts.extend(interests * 3)
        parts.extend(categories * 2)
        parts.extend(boosted_tags * 2)
        parts.extend(learning_prefs)
        parts.extend(goals)
        parts.extend(liked_signals * 2)
        parts.extend(completed_signals)
        parts.extend(fallback_signals)

    doc = " ".join(p for p in parts if p).strip()
    return doc or "technology learning creativity productivity"


def rank_activities(
    user_profile: Dict[str, Any],
    activities: List[Dict[str, Any]],
    available_minutes: int = 60,
    preferred_duration: int = 30,
    category: str = "all",
    difficulty: str = "all",
    search_query: str = "",
    top_k: int = 6,
) -> Dict[str, Any]:
    """Filter and rank candidate activities using TF-IDF + cosine similarity + adaptive weights."""
    disliked_titles = {
        str(t).strip().lower() for t in user_profile.get("dislikedTitles", [])
    }
    disliked_ids = {str(i) for i in user_profile.get("dislikedIds", [])}

    # 1. Deterministic duration, category, difficulty & dislike filtering
    filtered = []
    for act in activities:
        act_id = str(act.get("_id") or act.get("id") or "")
        title_lower = str(act.get("title", "")).strip().lower()
        if title_lower in disliked_titles or (act_id and act_id in disliked_ids):
            continue
        if int(act.get("durationMinutes", 30)) > int(available_minutes):
            continue
        if category and category != "all" and act.get("category") != category:
            continue
        if difficulty and difficulty != "all" and act.get("difficulty") != difficulty:
            continue
        filtered.append(act)

    if not filtered:
        return {
            "totalCandidates": len(activities),
            "filteredCount": 0,
            "recommendations": [],
        }

    # 2. TF-IDF Vectorisation & Cosine Similarity
    user_doc = build_user_query_document(user_profile, search_query=search_query)
    activity_docs = [build_activity_document(act) for act in filtered]

    vectorizer = TfidfVectorizer(stop_words="english", ngram_range=(1, 2), min_df=1)
    tfidf_matrix = vectorizer.fit_transform([user_doc] + activity_docs)
    cos_scores = cosine_similarity(tfidf_matrix[0:1], tfidf_matrix[1:]).flatten()

    category_weights: Dict[str, float] = user_profile.get("categoryWeights", {}) or {}
    tag_weights: Dict[str, float] = user_profile.get("tagWeights", {}) or {}
    explored_counts: Dict[str, int] = user_profile.get("exploredCategoryCounts", {}) or {}
    user_interest_tokens = {
        tok
        for interest in user_profile.get("interests", [])
        for tok in _normalize_text(interest).split()
        if len(tok) > 1
    }
    if search_query:
        for tok in _normalize_text(search_query).split():
            if len(tok) > 1:
                user_interest_tokens.add(tok)

    ranked = []
    for idx, act in enumerate(filtered):
        cos_sim = float(cos_scores[idx])
        cat = str(act.get("category", "learning"))
        cat_weight = float(category_weights.get(cat, 0.75))
        explore_bonus = min(0.15, float(explored_counts.get(cat, 0)) * 0.025)

        # Duration closeness bonus relative to user's preferred activity duration
        dur = int(act.get("durationMinutes", 30))
        dur_diff = abs(dur - int(preferred_duration))
        duration_fit = max(0.0, 1.0 - (dur_diff / max(int(available_minutes), 30)))

        # Tag weight influence
        tags = act.get("tags", []) or []
        tag_boost = sum((float(tag_weights.get(t, 1.0)) - 1.0) * 0.12 for t in tags)

        # Scale sparse TF-IDF cosine similarity into an intuitive [0, 1] signal
        scaled_cos = min(1.0, cos_sim * 2.4)
        if search_query:
            raw_score = (
                (scaled_cos * 0.72)
                + (min(cat_weight, 2.5) / 2.5) * 0.14
                + (duration_fit * 0.10)
                + tag_boost
            )
        else:
            raw_score = (
                (scaled_cos * 0.58)
                + (min(cat_weight, 2.5) / 2.5) * 0.24
                + (duration_fit * 0.12)
                + explore_bonus
                + tag_boost
            )
        relevance_pct = int(max(38, min(98, round(raw_score * 100))))

        # Transparent explanation
        matched_terms = [
            t for t in tags if any(tok in _normalize_text(t) for tok in user_interest_tokens)
        ]
        if not matched_terms:
            title_words = _normalize_text(act.get("title", "")).split()
            matched_terms = [w for w in title_words if w in user_interest_tokens][:2]

        reasons = []
        if matched_terms:
            reasons.append(f"matches {', '.join(matched_terms[:3])}")
        if cat_weight > 1.15:
            reasons.append(f"boosted by your {cat.replace('_', ' ')} affinity ({cat_weight:.2f}x)")
        if dur <= int(preferred_duration) + 10:
            reasons.append(f"fits your {dur}m session target")
        if not reasons:
            reasons.append(f"cosine similarity {cos_sim:.2f} with your profile")

        ranked.append(
            {
                **act,
                "cosineSimilarity": round(cos_sim, 4),
                "relevanceScore": relevance_pct,
                "rawScore": round(raw_score, 4),
                "sourceEngine": "ml-tfidf",
                "matchReason": f"TF-IDF {relevance_pct}% match: " + "; ".join(reasons),
            }
        )

    ranked.sort(key=lambda item: (item["rawScore"], item["cosineSimilarity"]), reverse=True)

    return {
        "totalCandidates": len(activities),
        "filteredCount": len(filtered),
        "recommendations": ranked[:top_k],
    }
