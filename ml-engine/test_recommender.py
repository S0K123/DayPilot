import unittest
from recommender import rank_activities


SAMPLE_CATALOG = [
    {
        "_id": "1",
        "title": "Train a Tiny Digit Classifier in Scikit-learn",
        "summary": "Fit LogisticRegression on digits dataset in Python.",
        "category": "ai",
        "durationMinutes": 40,
        "difficulty": "intermediate",
        "tags": ["machine-learning", "scikit-learn", "python"],
    },
    {
        "_id": "2",
        "title": "30-Min Lo-Fi 8-Bar Beat Sketch",
        "summary": "Layer drums and electric piano chords in a DAW.",
        "category": "music",
        "durationMinutes": 30,
        "difficulty": "beginner",
        "tags": ["producing", "lofi", "beats", "music"],
    },
    {
        "_id": "3",
        "title": "15-Min Desk-Reset Mobility & Posture Flow",
        "summary": "Release shoulder and hip tension with quick stretches.",
        "category": "fitness",
        "durationMinutes": 15,
        "difficulty": "beginner",
        "tags": ["mobility", "stretching", "fitness"],
    },
    {
        "_id": "4",
        "title": "45-Min Full-Body Dumbbell Strength Session",
        "summary": "Goblet squats and overhead press at the gym.",
        "category": "fitness",
        "durationMinutes": 45,
        "difficulty": "advanced",
        "tags": ["strength", "weights", "gym"],
    },
]


class TestRecommender(unittest.TestCase):
    def test_distinct_profiles_produce_different_top_recommendations(self):
        ai_user = {
            "interests": ["AI", "Python", "Machine Learning"],
            "preferredCategories": ["ai", "programming"],
            "categoryWeights": {"ai": 1.6, "music": 0.9, "fitness": 0.9},
        }
        music_user = {
            "interests": ["Music", "Lo-Fi Beats", "Producing"],
            "preferredCategories": ["music", "creativity"],
            "categoryWeights": {"music": 1.7, "ai": 0.8, "fitness": 1.0},
        }

        ai_res = rank_activities(ai_user, SAMPLE_CATALOG, available_minutes=60, top_k=3)
        music_res = rank_activities(music_user, SAMPLE_CATALOG, available_minutes=60, top_k=3)

        self.assertEqual(ai_res["recommendations"][0]["_id"], "1")
        self.assertEqual(music_res["recommendations"][0]["_id"], "2")
        self.assertGreater(ai_res["recommendations"][0]["cosineSimilarity"], 0.1)

    def test_duration_and_difficulty_filters(self):
        user = {"interests": ["Fitness", "Gym", "Strength"], "preferredCategories": ["fitness"]}
        res = rank_activities(
            user,
            SAMPLE_CATALOG,
            available_minutes=30,
            category="fitness",
            difficulty="beginner",
        )
        self.assertEqual(len(res["recommendations"]), 1)
        self.assertEqual(res["recommendations"][0]["_id"], "3")

    def test_dislike_and_search_query_influence(self):
        user = {
            "interests": ["Music"],
            "dislikedTitles": ["30-Min Lo-Fi 8-Bar Beat Sketch"],
        }
        res = rank_activities(
            user,
            SAMPLE_CATALOG,
            available_minutes=60,
            search_query="scikit learn python",
        )
        ids = [r["_id"] for r in res["recommendations"]]
        self.assertNotIn("2", ids)
        self.assertEqual(ids[0], "1")

    def test_liked_signals_and_custom_interests_shift_recommendations(self):
        user_a = {
            "interests": ["Music"],
            "preferredCategories": ["music"],
            "categoryWeights": {"music": 1.4, "fitness": 0.75, "ai": 0.75},
            "likedSignals": ["Lo-Fi Beats producing"],
        }
        user_b = {
            "interests": ["Fitness", "Mobility"],
            "preferredCategories": ["fitness"],
            "categoryWeights": {"fitness": 1.4, "music": 0.75, "ai": 0.75},
            "completedSignals": ["Desk-Reset Mobility"],
        }
        res_a = rank_activities(user_a, SAMPLE_CATALOG, available_minutes=60, top_k=2)
        res_b = rank_activities(user_b, SAMPLE_CATALOG, available_minutes=60, top_k=2)

        self.assertEqual(res_a["recommendations"][0]["category"], "music")
        self.assertEqual(res_b["recommendations"][0]["category"], "fitness")


if __name__ == "__main__":
    unittest.main()
