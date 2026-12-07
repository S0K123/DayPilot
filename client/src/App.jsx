import { useCallback, useEffect, useRef, useState } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { apiRequest } from './lib/api';
import { useLocalClock } from './hooks/useLocalClock';
import { LandingPage } from './pages/LandingPage';
import { DashboardPage } from './pages/DashboardPage';
import { PlanPage } from './pages/PlanPage';
import { DiscoverPage } from './pages/DiscoverPage';
import { ExplorePage } from './pages/ExplorePage';
import { ProfilePage } from './pages/ProfilePage';
import { SettingsPage } from './pages/SettingsPage';
import { AppShell } from './components/AppShell';
import { AuthModal } from './components/AuthModal';
import { TaskModal } from './components/TaskModal';
import { OnboardingWizard } from './components/OnboardingWizard';

function DaypilotWorkspace() {
  const { user, setUser, loading, loginDemo } = useAuth();
  const clock = useLocalClock();
  const [authModal, setAuthModal] = useState({ open: false, mode: 'login' });
  const [demoBusy, setDemoBusy] = useState(false);
  const [forceOnboarding, setForceOnboarding] = useState(false);

  const [activeTab, setActiveTab] = useState('dashboard');
  const [selectedDate, setSelectedDate] = useState(() => clock.dateStr);
  const prevTodayRef = useRef(clock.dateStr);

  // Automatically advance default selectedDate if computer clock rolls into a new day
  useEffect(() => {
    if (prevTodayRef.current !== clock.dateStr) {
      if (selectedDate === prevTodayRef.current) {
        setSelectedDate(clock.dateStr);
      }
      prevTodayRef.current = clock.dateStr;
    }
  }, [clock.dateStr, selectedDate]);

  const [tasksData, setTasksData] = useState(null);
  const [discoverQuickPicks, setDiscoverQuickPicks] = useState([]);
  const [discoverInitialMinutes, setDiscoverInitialMinutes] = useState(30);

  const [taskModal, setTaskModal] = useState({ open: false, task: null });
  const [toast, setToast] = useState('');

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3200);
  };

  const fetchTasks = useCallback(
    async (date = selectedDate) => {
      if (!user) return;
      const params = new URLSearchParams({
        date,
        localDate: clock.dateStr,
        currentTime: clock.time24,
      });
      const data = await apiRequest(`/tasks?${params.toString()}`);
      setTasksData(data);
    },
    [user, selectedDate, clock.dateStr, clock.time24]
  );

  const fetchQuickDiscover = useCallback(async () => {
    if (!user) return;
    try {
      const mins = user.preferences?.preferredActivityDuration || 30;
      const data = await apiRequest('/discover/recommendations', {
        method: 'POST',
        body: JSON.stringify({
          availableMinutes: mins,
          category: 'all',
          mood: 'any',
          localDate: clock.dateStr,
          currentTime: clock.time24,
          timezone: clock.timezone,
        }),
      });
      setDiscoverQuickPicks(data.recommendations || []);
    } catch {
      // Non-blocking on initial load
    }
  }, [user, clock.dateStr, clock.time24, clock.timezone]);

  useEffect(() => {
    if (user && (user.onboardingCompleted || !forceOnboarding)) {
      fetchTasks(selectedDate);
    }
  }, [user, selectedDate, fetchTasks, forceOnboarding]);

  useEffect(() => {
    if (user) {
      setDiscoverInitialMinutes(user.preferences?.preferredActivityDuration || 30);
      fetchQuickDiscover();
    }
  }, [user, fetchQuickDiscover]);

  const handleTryDemo = async () => {
    setDemoBusy(true);
    try {
      await loginDemo();
    } finally {
      setDemoBusy(false);
    }
  };

  const handleSavePreferences = async (payload) => {
    const res = await apiRequest('/preferences', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
    setUser(res.user);
    return res.user;
  };

  const handleCompleteOnboarding = async (payload) => {
    const res = await apiRequest('/preferences/onboarding', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    setUser(res.user);
    setForceOnboarding(false);
    showToast('Welcome to DAYPILOT! Your personalised workspace is ready.');
  };

  const handleSkipOnboarding = async () => {
    const res = await apiRequest('/preferences/onboarding', {
      method: 'POST',
      body: JSON.stringify({}),
    });
    setUser(res.user);
    setForceOnboarding(false);
  };

  const handleAddInterest = async (interest) => {
    const res = await apiRequest('/preferences/interests', {
      method: 'POST',
      body: JSON.stringify({ interest }),
    });
    setUser(res.user);
  };

  const handleRemoveInterest = async (interest) => {
    const res = await apiRequest('/preferences/interests', {
      method: 'DELETE',
      body: JSON.stringify({ interest }),
    });
    setUser(res.user);
  };

  const handleSaveTask = async (payload) => {
    if (taskModal.task) {
      await apiRequest(`/tasks/${taskModal.task._id}`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
      });
      showToast('Task updated.');
    } else {
      await apiRequest('/tasks', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      showToast('Task added to your plan.');
    }
    await fetchTasks(selectedDate);
  };

  const handleToggleTask = async (task) => {
    const nextStatus = task.status === 'completed' ? 'todo' : 'completed';
    await apiRequest(`/tasks/${task._id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status: nextStatus }),
    });
    await fetchTasks(selectedDate);
  };

  const handleDeleteTask = async (taskId) => {
    await apiRequest(`/tasks/${taskId}`, { method: 'DELETE' });
    showToast('Task removed.');
    await fetchTasks(selectedDate);
  };

  const handleUnscheduleTask = async (task) => {
    await apiRequest(`/tasks/${task._id}`, {
      method: 'PATCH',
      body: JSON.stringify({ scheduledDate: null, startTime: null }),
    });
    showToast('Moved back to unscheduled backlog.');
    await fetchTasks(selectedDate);
  };

  const handleToggleSubtask = async (task, index) => {
    const updated = task.subtasks.map((s, idx) =>
      idx === index ? { ...s, done: !s.done } : s
    );
    await apiRequest(`/tasks/${task._id}`, {
      method: 'PATCH',
      body: JSON.stringify({ subtasks: updated }),
    });
    await fetchTasks(selectedDate);
  };

  const handleBreakdownTask = async (taskId) => {
    const res = await apiRequest(`/tasks/${taskId}/breakdown`, {
      method: 'POST',
      body: JSON.stringify({ saveToTask: true }),
    });
    showToast(res.tip || 'Subtasks generated.');
    await fetchTasks(selectedDate);
  };

  const handleRequestAiSchedule = async (date, availableMinutes = null) => {
    return apiRequest('/tasks/ai-suggest', {
      method: 'POST',
      body: JSON.stringify({
        date,
        localDate: clock.dateStr,
        currentTime: clock.time24,
        timezone: clock.timezone,
        availableMinutes,
      }),
    });
  };

  const handleRequestNlPlan = async (date, promptText, availableMinutes = null) => {
    return apiRequest('/tasks/nl-plan', {
      method: 'POST',
      body: JSON.stringify({
        date,
        promptText,
        localDate: clock.dateStr,
        currentTime: clock.time24,
        timezone: clock.timezone,
        availableMinutes,
      }),
    });
  };

  const handleApplyAiSchedule = async (date, proposals) => {
    await apiRequest('/tasks/apply-schedule', {
      method: 'POST',
      body: JSON.stringify({ date, proposals }),
    });
    showToast(`Applied ${proposals.length} scheduled block${proposals.length > 1 ? 's' : ''}.`);
    await fetchTasks(date);
  };

  const handleFetchRecommendations = async ({
    availableMinutes,
    preferredDuration,
    category,
    difficulty,
    mood,
    searchQuery,
    includeAiDiscovery,
  }) => {
    return apiRequest('/discover/recommendations', {
      method: 'POST',
      body: JSON.stringify({
        availableMinutes,
        preferredDuration,
        category,
        difficulty,
        mood,
        searchQuery,
        includeAiDiscovery,
        localDate: clock.dateStr,
        currentTime: clock.time24,
        timezone: clock.timezone,
      }),
    });
  };

  const handleFeedback = async (payload) => {
    const res = await apiRequest('/preferences/feedback', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    setUser((prev) =>
      prev
        ? {
            ...prev,
            categoryWeights: res.categoryWeights,
            tagWeights: res.tagWeights,
            exploredCategoryCounts: res.exploredCategoryCounts,
            savedActivityIds: res.savedActivityIds,
            completedActivityIds: res.completedActivityIds,
            likedActivityIds: res.likedActivityIds,
            dislikedActivityIds: res.dislikedActivityIds,
          }
        : prev
    );
    if (payload.action === 'like') showToast('Liked — ML weights updated!');
    if (payload.action === 'dislike') showToast('Got it — lowering weight for similar items.');
    if (payload.action === 'complete') showToast('Marked completed — interest weight boosted!');
    if (payload.action === 'save')
      showToast(res.saved ? 'Saved to Explore bookmarks.' : 'Removed from bookmarks.');
    return res;
  };

  const handleScheduleActivity = async (activity) => {
    const res = await apiRequest('/discover/schedule', {
      method: 'POST',
      body: JSON.stringify({
        activityId: activity._id,
        title: activity.title,
        summary: activity.summary,
        category: activity.category,
        durationMinutes: activity.durationMinutes,
        tags: activity.tags,
        date: selectedDate,
        localDate: clock.dateStr,
        currentTime: clock.time24,
      }),
    });
    if (res.updatedWeights) {
      setUser((prev) => (prev ? { ...prev, categoryWeights: res.updatedWeights } : prev));
    }
    showToast(
      res.scheduledIntoSlot
        ? `Scheduled "${activity.title}" at ${res.task.startTime}!`
        : `Added "${activity.title}" to your task backlog.`
    );
    await fetchTasks(selectedDate);
  };

  const handleQuickDiscover = (minutes) => {
    setDiscoverInitialMinutes(minutes);
    setActiveTab('discover');
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <div className="text-sm font-semibold text-slate-500">Loading DAYPILOT...</div>
      </div>
    );
  }

  if (!user) {
    return (
      <>
        <LandingPage
          onOpenAuth={(mode) => setAuthModal({ open: true, mode })}
          onTryDemo={handleTryDemo}
          demoBusy={demoBusy}
        />
        <AuthModal
          isOpen={authModal.open}
          initialMode={authModal.mode}
          onClose={() => setAuthModal({ open: false, mode: 'login' })}
        />
      </>
    );
  }

  if (user.onboardingCompleted === false || forceOnboarding) {
    return (
      <OnboardingWizard
        user={user}
        onComplete={handleCompleteOnboarding}
        onSkip={handleSkipOnboarding}
      />
    );
  }

  return (
    <>
      <AppShell
        activeTab={activeTab}
        clock={clock}
        onNavigate={setActiveTab}
        onNewTask={() => setTaskModal({ open: true, task: null })}
        onQuickDiscover={handleQuickDiscover}
      >
        {activeTab === 'dashboard' && (
          <DashboardPage
            user={user}
            clock={clock}
            tasksData={tasksData}
            discoverQuickPicks={discoverQuickPicks}
            onToggleTask={handleToggleTask}
            onNavigate={setActiveTab}
            onQuickDiscover={handleQuickDiscover}
            onScheduleActivity={handleScheduleActivity}
            onNewTask={() => setTaskModal({ open: true, task: null })}
          />
        )}

        {activeTab === 'plan' && (
          <PlanPage
            clock={clock}
            tasksData={tasksData}
            selectedDate={selectedDate}
            onChangeDate={setSelectedDate}
            onNewTask={() => setTaskModal({ open: true, task: null })}
            onEditTask={(task) => setTaskModal({ open: true, task })}
            onToggleTask={handleToggleTask}
            onDeleteTask={handleDeleteTask}
            onUnscheduleTask={handleUnscheduleTask}
            onToggleSubtask={handleToggleSubtask}
            onBreakdownTask={handleBreakdownTask}
            onRequestAiSchedule={handleRequestAiSchedule}
            onRequestNlPlan={handleRequestNlPlan}
            onApplyAiSchedule={handleApplyAiSchedule}
          />
        )}

        {activeTab === 'discover' && (
          <DiscoverPage
            user={user}
            clock={clock}
            initialMinutes={discoverInitialMinutes}
            onFetchRecommendations={handleFetchRecommendations}
            onFeedback={handleFeedback}
            onScheduleActivity={handleScheduleActivity}
          />
        )}

        {activeTab === 'explore' && (
          <ExplorePage
            clock={clock}
            user={user}
            onFetchExplore={(cat, search = '') =>
              apiRequest(
                `/explore?category=${encodeURIComponent(cat)}&search=${encodeURIComponent(search)}`
              )
            }
            onGenerateSpark={(body) =>
              apiRequest('/explore/spark', {
                method: 'POST',
                body: JSON.stringify({
                  ...body,
                  localDate: clock.dateStr,
                  currentTime: clock.time24,
                  timezone: clock.timezone,
                  availableMinutes: user?.preferences?.availableFreeTimeMinutes || 45,
                }),
              })
            }
            onCreateCustomIdea={(body) =>
              apiRequest('/explore/custom', {
                method: 'POST',
                body: JSON.stringify(body),
              })
            }
            onFeedback={handleFeedback}
            onScheduleActivity={handleScheduleActivity}
          />
        )}

        {activeTab === 'profile' && (
          <ProfilePage
            user={user}
            onSavePreferences={handleSavePreferences}
            onAddInterest={handleAddInterest}
            onRemoveInterest={handleRemoveInterest}
            onLaunchOnboarding={() => setForceOnboarding(true)}
          />
        )}

        {activeTab === 'settings' && (
          <SettingsPage
            user={user}
            onFetchPreferences={() => apiRequest('/preferences')}
            onSavePreferences={handleSavePreferences}
            onResetWeights={async () => {
              const res = await apiRequest('/preferences/reset-weights', { method: 'POST' });
              setUser(res.user);
            }}
          />
        )}
      </AppShell>

      <TaskModal
        isOpen={taskModal.open}
        task={taskModal.task}
        freeSlots={tasksData?.freeSlots || []}
        defaultDate={selectedDate}
        onClose={() => setTaskModal({ open: false, task: null })}
        onSave={handleSaveTask}
      />

      {toast && (
        <div className="fixed bottom-6 right-5 z-50 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white shadow-lg">
          {toast}
        </div>
      )}
    </>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <DaypilotWorkspace />
    </AuthProvider>
  );
}
