"""
FastAPI microservice exposing DAYPILOT's Scikit-learn TF-IDF recommendation engine.
"""

from typing import List, Dict, Any, Optional
from fastapi import FastAPI
from pydantic import BaseModel, Field
from recommender import rank_activities

app = FastAPI(
    title="DAYPILOT ML Recommendation Engine",
    version="1.0.0",
    description="Content-based TF-IDF + Cosine Similarity recommendation service",
)


class UserProfilePayload(BaseModel):
    interests: List[str] = Field(default_factory=list)
    preferredCategories: List[str] = Field(default_factory=list)
    learningPreferences: List[str] = Field(default_factory=list)
    goals: List[str] = Field(default_factory=list)
    likedSignals: List[str] = Field(default_factory=list)
    completedSignals: List[str] = Field(default_factory=list)
    positiveSignals: List[str] = Field(default_factory=list)
    categoryWeights: Dict[str, float] = Field(default_factory=dict)
    tagWeights: Dict[str, float] = Field(default_factory=dict)
    exploredCategoryCounts: Dict[str, int] = Field(default_factory=dict)
    dislikedTitles: List[str] = Field(default_factory=list)
    dislikedIds: List[str] = Field(default_factory=list)


class RecommendRequest(BaseModel):
    userProfile: UserProfilePayload
    activities: List[Dict[str, Any]]
    availableMinutes: int = 60
    preferredDuration: int = 30
    category: str = "all"
    difficulty: str = "all"
    searchQuery: str = ""
    topK: int = 6


@app.get("/health")
def health():
    return {
        "status": "ok",
        "service": "daypilot-ml-engine",
        "algorithm": "scikit-learn-tfidf-cosine",
    }


@app.post("/recommend")
def recommend(req: RecommendRequest):
    result = rank_activities(
        user_profile=req.userProfile.model_dump(),
        activities=req.activities,
        available_minutes=req.availableMinutes,
        preferred_duration=req.preferredDuration,
        category=req.category,
        difficulty=req.difficulty,
        search_query=req.searchQuery,
        top_k=req.topK,
    )
    return {
        "engine": "fastapi-sklearn-tfidf",
        **result,
    }
