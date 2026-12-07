import test from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { createApp } from '../src/app.js';
import { ensureDemoUser, seedCatalogIfEmpty } from '../src/services/seedService.js';

let mongod;
let server;
let baseUrl;

test.before(async () => {
  mongod = await MongoMemoryServer.create();
  await mongoose.connect(mongod.getUri());
  await seedCatalogIfEmpty();
  await ensureDemoUser();

  const app = createApp();
  await new Promise((resolve) => {
    server = app.listen(0, () => {
      const { port } = server.address();
      baseUrl = `http://127.0.0.1:${port}/api`;
      resolve();
    });
  });
});

test.after(async () => {
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
  await mongoose.disconnect();
  if (mongod) {
    await mongod.stop();
  }
});

async function req(path, options = {}, token = null) {
  const res = await fetch(`${baseUrl}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers || {}),
    },
  });
  const body = await res.json();
  return { status: res.status, body };
}

test('health endpoint returns ok', async () => {
  const { status, body } = await req('/health');
  assert.equal(status, 200);
  assert.equal(body.status, 'ok');
});

test('starter auth, task CRUD, conflict detection, genuine stats, and AI suggest/apply flow', async () => {
  const demo = await req('/auth/demo', { method: 'POST' });
  assert.equal(demo.status, 200);
  assert.ok(demo.body.token);
  assert.notEqual(demo.body.user.name, 'Alex Rivera');
  const token = demo.body.token;

  const list = await req('/tasks', {}, token);
  assert.equal(list.status, 200);
  assert.ok(list.body.tasks.length >= 3);
  assert.equal(list.body.stats.completedCount, 0);
  assert.equal(list.body.stats.genuineStreakDays, 0);

  // Schedule an 11:00-12:00 task, then verify 11:15 overlap returns 409
  const today = list.body.date;
  const anchorRes = await req(
    '/tasks',
    {
      method: 'POST',
      body: JSON.stringify({
        title: 'Anchor Focus Block',
        estimatedMinutes: 60,
        scheduledDate: today,
        startTime: '11:00',
      }),
    },
    token
  );
  assert.equal(anchorRes.status, 201);

  const conflictRes = await req(
    '/tasks',
    {
      method: 'POST',
      body: JSON.stringify({
        title: 'Conflicting Study Block',
        estimatedMinutes: 30,
        scheduledDate: today,
        startTime: '11:15',
      }),
    },
    token
  );
  assert.equal(conflictRes.status, 409);

  // Completing a task genuinely increments genuineStreakDays from 0 -> 1
  await req(
    `/tasks/${anchorRes.body.task._id}`,
    { method: 'PATCH', body: JSON.stringify({ status: 'completed' }) },
    token
  );
  const afterComplete = await req('/tasks', {}, token);
  assert.equal(afterComplete.body.stats.genuineStreakDays, 1);

  // AI schedule suggestion proposes slots without mutating tasks
  const suggestRes = await req(
    '/tasks/ai-suggest',
    { method: 'POST', body: JSON.stringify({ date: today, currentTime: '08:00' }) },
    token
  );
  assert.equal(suggestRes.status, 200);
  assert.ok(Array.isArray(suggestRes.body.proposals));
  assert.ok(suggestRes.body.proposals.length > 0);

  // Apply first proposal
  const firstProposal = suggestRes.body.proposals[0];
  const applyRes = await req(
    '/tasks/apply-schedule',
    {
      method: 'POST',
      body: JSON.stringify({ date: today, proposals: [firstProposal] }),
    },
    token
  );
  assert.equal(applyRes.status, 200);
  assert.equal(applyRes.body.updatedCount, 1);
});

test('discover recommendations, feedback weighting, and explore spark flow', async () => {
  const demo = await req('/auth/demo', { method: 'POST' });
  const token = demo.body.token;

  const rec = await req(
    '/discover/recommendations',
    {
      method: 'POST',
      body: JSON.stringify({ availableMinutes: 30, category: 'technology', mood: 'any' }),
    },
    token
  );
  assert.equal(rec.status, 200);
  assert.ok(rec.body.recommendations.length > 0);

  const first = rec.body.recommendations[0];
  const fb = await req(
    '/preferences/feedback',
    {
      method: 'POST',
      body: JSON.stringify({
        activityId: first._id,
        activityTitle: first.title,
        category: first.category,
        tags: first.tags,
        action: 'like',
      }),
    },
    token
  );
  assert.equal(fb.status, 200);
  assert.ok(fb.body.categoryWeights[first.category] > 1.0);

  const explore = await req('/explore', {}, token);
  assert.equal(explore.status, 200);
  assert.ok(explore.body.challenges.length > 0);

  const history = await req('/recommendations/history', {}, token);
  assert.equal(history.status, 200);
  assert.ok(history.body.history.length > 0);

  const activities = await req('/activities?maxDuration=30', {}, token);
  assert.equal(activities.status, 200);
  assert.ok(activities.body.activities.length > 0);
});

test('user registration, interactive onboarding, and custom interest CRUD', async () => {
  const email = `maya_${Date.now()}@university.edu`;
  const reg = await req('/auth/register', {
    method: 'POST',
    body: JSON.stringify({
      name: 'Maya Lin',
      email,
      password: 'password123',
      age: 19,
      persona: 'student',
    }),
  });
  assert.equal(reg.status, 201);
  assert.equal(reg.body.user.onboardingCompleted, false);
  const token = reg.body.token;

  const onboard = await req(
    '/preferences/onboarding',
    {
      method: 'POST',
      body: JSON.stringify({
        name: 'Maya Lin',
        age: 19,
        interests: ['AI', 'Programming', 'Astrophysics', 'Indie Film'],
        categories: ['technology', 'learning', 'creativity'],
        learningPreferences: ['Hands-on Projects', 'Deep Reading'],
        availableFreeTimeMinutes: 90,
        preferredActivityDuration: 30,
        goals: ['Build a robotics project'],
      }),
    },
    token
  );
  assert.equal(onboard.status, 200);
  assert.equal(onboard.body.user.onboardingCompleted, true);
  assert.ok(onboard.body.user.preferences.interests.includes('Astrophysics'));
  assert.equal(onboard.body.userPreferences.availableFreeTimeMinutes, 90);

  const added = await req(
    '/preferences/interests',
    { method: 'POST', body: JSON.stringify({ interest: 'Origami Engineering' }) },
    token
  );
  assert.equal(added.status, 200);
  assert.ok(added.body.user.preferences.interests.includes('Origami Engineering'));

  const removed = await req(
    '/preferences/interests',
    { method: 'DELETE', body: JSON.stringify({ interest: 'Origami Engineering' }) },
    token
  );
  assert.equal(removed.status, 200);
  assert.ok(!removed.body.user.preferences.interests.includes('Origami Engineering'));

  const profile = await req('/profile', {}, token);
  assert.equal(profile.status, 200);
  assert.equal(profile.body.userPreferences.preferredActivityDuration, 30);
});

test('105+ dataset, NL Gemini planning, multi-profile ML ranking, open-ended discovery, and adaptive feedback', async () => {
  // 1. Verify >= 100 curated activities seeded
  const demo = await req('/auth/demo', { method: 'POST' });
  const demoToken = demo.body.token;
  const allActs = await req('/activities', {}, demoToken);
  assert.equal(allActs.status, 200);
  assert.ok(allActs.body.activities.length >= 100, `Expected >= 100 activities, got ${allActs.body.activities.length}`);

  // 2. Natural-language planning request with simulated 6:00 PM + 2 hours -> allocates inside 18:00-20:00
  const today = (await req('/tasks', {}, demoToken)).body.date;
  const nlPlan = await req(
    '/tasks/nl-plan',
    {
      method: 'POST',
      body: JSON.stringify({
        date: today,
        localDate: today,
        currentTime: '18:00',
        timezone: 'Asia/Kolkata',
        availableMinutes: 120,
        promptText: 'I have two hours free today. I want to study AI, exercise and read.',
      }),
    },
    demoToken
  );
  assert.equal(nlPlan.status, 200);
  assert.ok(nlPlan.body.proposals.length >= 2);
  assert.equal(nlPlan.body.proposals[0].isNewTask, true);
  assert.ok(nlPlan.body.proposals[0].startTime >= '18:00', 'Must not schedule in passed slots');
  assert.ok(nlPlan.body.proposals[nlPlan.body.proposals.length - 1].endTime <= '20:00', 'Must fit 2-hour window');

  const applyNl = await req(
    '/tasks/apply-schedule',
    {
      method: 'POST',
      body: JSON.stringify({ date: today, proposals: [nlPlan.body.proposals[0]] }),
    },
    demoToken
  );
  assert.equal(applyNl.status, 200);
  assert.equal(applyNl.body.updatedCount, 1);

  // 3. Multi-profile recommendation divergence
  const makeUser = async (name, interests, categories) => {
    const email = `${name.toLowerCase().replace(/\s+/g, '')}_${Date.now()}@test.edu`;
    const r = await req('/auth/register', {
      method: 'POST',
      body: JSON.stringify({ name, email, password: 'password123', age: 20, interests, categories }),
    });
    await req(
      '/preferences/onboarding',
      {
        method: 'POST',
        body: JSON.stringify({ interests, categories, availableFreeTimeMinutes: 90, preferredActivityDuration: 30 }),
      },
      r.body.token
    );
    return r.body.token;
  };

  const aiToken = await makeUser('AI Builder', ['AI', 'Machine Learning', 'Python', 'Scikit-learn'], ['ai', 'programming']);
  const musicToken = await makeUser('Music Athlete', ['Music', 'Lo-Fi Beats', 'Guitar', 'Fitness', 'HIIT'], ['music', 'fitness']);

  const aiRecs = await req(
    '/discover/recommendations',
    { method: 'POST', body: JSON.stringify({ availableMinutes: 60, category: 'all' }) },
    aiToken
  );
  const musicRecs = await req(
    '/discover/recommendations',
    { method: 'POST', body: JSON.stringify({ availableMinutes: 60, category: 'all' }) },
    musicToken
  );

  assert.equal(aiRecs.status, 200);
  assert.equal(musicRecs.status, 200);
  assert.ok(aiRecs.body.mlRecommendations[0].relevanceScore > 0);
  assert.notEqual(
    aiRecs.body.mlRecommendations[0].title,
    musicRecs.body.mlRecommendations[0].title
  );

  // 4. Open-ended discovery ("I want to explore quantum computing.") + tagged persistence
  const openRes = await req(
    '/discover/recommendations',
    {
      method: 'POST',
      body: JSON.stringify({
        availableMinutes: 60,
        searchQuery: 'I want to explore quantum computing.',
        includeAiDiscovery: true,
      }),
    },
    aiToken
  );
  assert.equal(openRes.status, 200);
  assert.ok(openRes.body.aiDiscovery.items.length > 0);

  // 5. Explore custom idea + complete + dislike feedback adaptation
  const customIdea = await req(
    '/explore/custom',
    {
      method: 'POST',
      body: JSON.stringify({
        title: 'Build a Mini Telescope Mirror Tracker',
        category: 'technology',
        durationMinutes: 45,
      }),
    },
    aiToken
  );
  assert.equal(customIdea.status, 201);

  const actId = customIdea.body.activity._id;
  const beforeProfile = await req('/profile', {}, aiToken);
  const prevTechWeight = beforeProfile.body.user.categoryWeights.technology ?? 1.0;

  const completeFb = await req(
    '/preferences/feedback',
    {
      method: 'POST',
      body: JSON.stringify({ activityId: actId, action: 'complete' }),
    },
    aiToken
  );
  assert.equal(completeFb.status, 200);
  assert.ok(completeFb.body.completedActivityIds.includes(String(actId)));
  assert.ok(completeFb.body.categoryWeights.technology > prevTechWeight);

  // Verify persistence across logout / re-login & cross-user isolation
  const freshUserEmail = `isolated_${Date.now()}@test.edu`;
  const regIsolated = await req('/auth/register', {
    method: 'POST',
    body: JSON.stringify({
      name: 'Isolated User',
      email: freshUserEmail,
      password: 'password123',
      age: 22,
      interests: ['Music'],
      categories: ['music'],
    }),
  });
  assert.equal(regIsolated.body.user.categoryWeights.music, 1.4);
  assert.equal(regIsolated.body.user.categoryWeights.technology, 0.75);

  // Like music activity on freshUser, re-login, and confirm persisted weight + isolation
  const mRecs = await req(
    '/discover/recommendations',
    { method: 'POST', body: JSON.stringify({ availableMinutes: 45, category: 'music' }) },
    regIsolated.body.token
  );
  const mAct = mRecs.body.mlRecommendations[0];
  await req(
    '/preferences/feedback',
    { method: 'POST', body: JSON.stringify({ activityId: mAct._id, action: 'like' }) },
    regIsolated.body.token
  );

  const relogin = await req('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email: freshUserEmail, password: 'password123' }),
  });
  assert.equal(relogin.status, 200);
  assert.ok(relogin.body.user.categoryWeights.music > 1.4);
  assert.equal(relogin.body.user.categoryWeights.technology, 0.75);

  const firstMusicRec = musicRecs.body.mlRecommendations[0];
  const dislikeFb = await req(
    '/preferences/feedback',
    {
      method: 'POST',
      body: JSON.stringify({
        activityId: firstMusicRec._id,
        activityTitle: firstMusicRec.title,
        category: firstMusicRec.category,
        action: 'dislike',
      }),
    },
    musicToken
  );
  assert.equal(dislikeFb.status, 200);
  assert.ok(dislikeFb.body.dislikedActivityIds.includes(String(firstMusicRec._id)));
});
