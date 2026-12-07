import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyAdaptiveFeedbackWeights,
  applyPreferenceWeightsUpdate,
  computeInitialWeights,
  WEIGHT_BOUNDS,
} from '../src/utils/preferenceWeights.js';

function makeMockUser(selectedCategories = [], interests = []) {
  const { categoryWeights, tagWeights } = computeInitialWeights({
    selectedCategories,
    interests,
  });
  return {
    preferences: { categories: selectedCategories, interests },
    categoryWeights: new Map(Object.entries(categoryWeights)),
    tagWeights: new Map(Object.entries(tagWeights)),
    likedActivityIds: [],
    dislikedActivityIds: [],
    completedActivityIds: [],
    savedActivityIds: [],
  };
}

test('initial preference weights distinguish selected vs unselected categories and custom interests', () => {
  const { categoryWeights, tagWeights } = computeInitialWeights({
    selectedCategories: ['ai', 'music'],
    interests: ['Quantum Computing', 'Astrophotography'],
  });

  assert.equal(categoryWeights.ai, WEIGHT_BOUNDS.selectedInitial); // 1.4
  assert.equal(categoryWeights.music, WEIGHT_BOUNDS.selectedInitial); // 1.4
  assert.equal(categoryWeights.fitness, WEIGHT_BOUNDS.unselectedInitial); // 0.75
  assert.equal(categoryWeights.reading, WEIGHT_BOUNDS.unselectedInitial); // 0.75
  assert.equal(tagWeights['astrophotography'], WEIGHT_BOUNDS.selectedInitial);
  assert.equal(tagWeights['quantum computing'], WEIGHT_BOUNDS.selectedInitial);
});

test('explicit like carries stronger signal than completion and duplicate actions are prevented', () => {
  const userA = makeMockUser(['ai'], ['AI']);
  const userB = makeMockUser(['ai'], ['AI']);

  const likeRes = applyAdaptiveFeedbackWeights({
    user: userA,
    category: 'ai',
    tags: ['llm'],
    action: 'like',
    activityId: 'act1',
  });
  userA.likedActivityIds.push('act1');

  const completeRes = applyAdaptiveFeedbackWeights({
    user: userB,
    category: 'ai',
    tags: ['llm'],
    action: 'complete',
    activityId: 'act2',
  });
  userB.completedActivityIds.push('act2');

  assert.ok(likeRes.appliedCategoryDelta > completeRes.appliedCategoryDelta);
  assert.ok(userA.categoryWeights.get('ai') > userB.categoryWeights.get('ai'));

  // Duplicate identical like does not double-count
  const dupLike = applyAdaptiveFeedbackWeights({
    user: userA,
    category: 'ai',
    tags: ['llm'],
    action: 'like',
    activityId: 'act1',
  });
  assert.equal(dupLike.skippedDuplicate, true);
  assert.equal(dupLike.appliedCategoryDelta, 0);
});

test('save toggle reverses weight cleanly and diminishing returns keep repeated actions bounded', () => {
  const user = makeMockUser(['creativity'], ['Design']);
  const before = user.categoryWeights.get('creativity');

  applyAdaptiveFeedbackWeights({
    user,
    category: 'creativity',
    tags: ['figma'],
    action: 'save',
    activityId: 'act9',
    isRemovingSave: false,
  });
  assert.ok(user.categoryWeights.get('creativity') > before);

  applyAdaptiveFeedbackWeights({
    user,
    category: 'creativity',
    tags: ['figma'],
    action: 'save',
    activityId: 'act9',
    isRemovingSave: true,
  });
  assert.equal(user.categoryWeights.get('creativity'), before);

  const d0 = applyAdaptiveFeedbackWeights({
    user,
    category: 'fitness',
    action: 'explore',
    recentSameCategoryActions: 0,
  });
  const d4 = applyAdaptiveFeedbackWeights({
    user,
    category: 'fitness',
    action: 'explore',
    recentSameCategoryActions: 4,
  });
  assert.ok(d4.appliedCategoryDelta < d0.appliedCategoryDelta);

  // Respect upper bound
  for (let i = 0; i < 30; i++) {
    applyAdaptiveFeedbackWeights({
      user,
      category: 'creativity',
      action: 'like',
      activityId: `unique_${i}`,
      recentSameCategoryActions: i,
    });
  }
  assert.ok(user.categoryWeights.get('creativity') <= WEIGHT_BOUNDS.max);
});

test('updating preferences preserves prior learned adjustments', () => {
  const user = makeMockUser(['technology'], ['Web']);
  // User learns strong preference for music through feedback
  applyAdaptiveFeedbackWeights({
    user,
    category: 'music',
    tags: ['lofi'],
    action: 'like',
    activityId: 'm1',
  });
  applyAdaptiveFeedbackWeights({
    user,
    category: 'music',
    tags: ['lofi'],
    action: 'like',
    activityId: 'm2',
  });
  const learnedMusicWeight = user.categoryWeights.get('music');
  assert.ok(learnedMusicWeight > WEIGHT_BOUNDS.unselectedInitial);

  // User edits interests later; learned music weight must not be wiped
  applyPreferenceWeightsUpdate(user, {
    selectedCategories: ['technology', 'ai'],
    interests: ['Web', 'AI'],
    isInitialOnboarding: false,
  });
  assert.equal(user.categoryWeights.get('music'), learnedMusicWeight);
});
