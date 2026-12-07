import {
  Compass,
  CalendarCheck2,
  Sparkles,
  Telescope,
  SlidersHorizontal,
  ArrowRight,
  CheckCircle2,
  Clock,
  Zap,
  ShieldCheck,
  Target,
  Brain,
  HeartHandshake,
  Layers,
} from 'lucide-react';

export function LandingPage({ onOpenAuth, onTryDemo, demoBusy }) {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 to-cyan-500 text-white shadow-soft">
              <Compass className="h-5 w-5" />
            </div>
            <div>
              <span className="text-lg font-extrabold tracking-tight text-slate-900">
                DAYPILOT
              </span>
              <span className="hidden text-[11px] font-medium text-slate-400 sm:block">
                Your Day, Your Possibilities.
              </span>
            </div>
          </div>

          <nav className="hidden items-center gap-6 text-sm font-semibold text-slate-600 md:flex">
            <a href="#modules" className="hover:text-slate-900">
              Modules
            </a>
            <a href="#how-it-works" className="hover:text-slate-900">
              How It Works
            </a>
            <a href="#benefits" className="hover:text-slate-900">
              Benefits
            </a>
          </nav>

          <div className="flex items-center gap-2.5">
            <button
              onClick={() => onOpenAuth('login')}
              className="rounded-xl px-3.5 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100"
            >
              Sign In
            </button>
            <button
              onClick={() => onOpenAuth('register')}
              className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700"
            >
              Get Started
            </button>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative overflow-hidden border-b border-slate-200/70 bg-white">
        <div className="pointer-events-none absolute -top-24 right-0 h-96 w-96 rounded-full bg-indigo-100/60 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 left-0 h-80 w-80 rounded-full bg-cyan-100/50 blur-3xl" />

        <div className="relative mx-auto grid max-w-6xl items-center gap-12 px-4 py-14 sm:px-6 lg:grid-cols-12 lg:py-20">
          <div className="lg:col-span-6">
            <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-indigo-200 bg-indigo-50 px-3.5 py-1 text-xs font-semibold text-indigo-700">
              <Sparkles className="h-3.5 w-3.5" />
              Your Day, Your Possibilities. · Built for Ages 16–25
            </div>

            <h1 className="text-4xl font-extrabold tracking-tight text-slate-900 sm:text-5xl">
              Plan with clarity.{' '}
              <span className="bg-gradient-to-r from-indigo-600 to-cyan-500 bg-clip-text text-transparent">
                Discover what excites you.
              </span>
            </h1>

            <p className="mt-4 max-w-xl text-base leading-relaxed text-slate-600 sm:text-lg">
              DAYPILOT is your everyday planning and discovery assistant—combining
              predictable task scheduling with personalized activity discovery so
              your free time builds skills, energy, and curiosity.
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-3">
              <button
                onClick={() => onOpenAuth('register')}
                className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 text-sm font-semibold text-white shadow-soft transition hover:bg-indigo-700"
              >
                Get Started Free
                <ArrowRight className="h-4 w-4" />
              </button>
              <button
                onClick={onTryDemo}
                disabled={demoBusy}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-semibold text-slate-700 shadow-xs transition hover:bg-slate-50 disabled:opacity-60"
              >
                {demoBusy ? 'Opening Workspace...' : 'Explore Starter Preview'}
              </button>
            </div>

            <div className="mt-6 flex flex-wrap items-center gap-5 text-xs font-medium text-slate-500">
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                Conflict-free scheduling
              </span>
              <span className="flex items-center gap-1.5">
                <Zap className="h-4 w-4 text-indigo-500" />
                Custom interest personalisation
              </span>
              <span className="flex items-center gap-1.5">
                <ShieldCheck className="h-4 w-4 text-cyan-500" />
                AI-ready architecture
              </span>
            </div>
          </div>

          {/* Interactive SaaS Preview Widget */}
          <div className="lg:col-span-6">
            <div className="rounded-3xl border border-slate-200 bg-slate-50/80 p-4 shadow-xl sm:p-5">
              <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-card">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <div>
                    <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                      Today’s Snapshot
                    </div>
                    <div className="text-base font-bold text-slate-900">
                      Sample Daily Plan
                    </div>
                  </div>
                  <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600">
                    Example Preview
                  </span>
                </div>

                <div className="mt-3 space-y-2.5">
                  <div className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50 px-3 py-2.5">
                    <div className="flex items-center gap-2.5">
                      <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                      <div>
                        <div className="text-xs font-semibold text-slate-500 line-through">
                          Algorithms Lab Write-up
                        </div>
                        <div className="text-[11px] text-slate-400">09:00 – 09:45 · Academic</div>
                      </div>
                    </div>
                    <span className="rounded-md bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                      Done
                    </span>
                  </div>

                  <div className="flex items-center justify-between rounded-xl border border-indigo-200 bg-indigo-50/70 px-3 py-2.5">
                    <div className="flex items-center gap-2.5">
                      <Clock className="h-4 w-4 text-indigo-600" />
                      <div>
                        <div className="text-xs font-bold text-indigo-950">
                          Prepare Showcase Pitch Slides
                        </div>
                        <div className="text-[11px] text-indigo-700">
                          13:30 – 14:15 · Suggested in open slot
                        </div>
                      </div>
                    </div>
                    <span className="rounded-md bg-white px-2 py-0.5 text-[10px] font-semibold text-indigo-700 shadow-2xs">
                      AI Pick
                    </span>
                  </div>
                </div>

                <div className="mt-4 rounded-xl border border-cyan-200/80 bg-gradient-to-r from-indigo-50/60 to-cyan-50/70 p-3">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold text-indigo-700">
                      <Sparkles className="h-3.5 w-3.5" />
                      30 min free before dinner?
                    </span>
                    <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-semibold text-rose-600">
                      Creativity
                    </span>
                  </div>
                  <div className="mt-1 text-xs font-bold text-slate-900">
                    30-Minute Lo-Fi Beat or Melody Sketch
                  </div>
                  <div className="mt-0.5 text-[11px] text-slate-600">
                    Matched to your Music & UI Design interests · +1 click to schedule
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* PLAN, DISCOVER, EXPLORE & PERSONALISE Introduction */}
      <section id="modules" className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
        <div className="mb-10 max-w-2xl">
          <span className="text-xs font-bold uppercase tracking-wider text-indigo-600">
            Core Platform
          </span>
          <h2 className="mt-1 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
            PLAN, DISCOVER, and EXPLORE in one workspace
          </h2>
          <p className="mt-2 text-sm text-slate-600 sm:text-base">
            Every recommendation can become a scheduled block, and every preference shapes your daily feed.
          </p>
        </div>

        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {[
            {
              icon: CalendarCheck2,
              title: 'PLAN',
              color: 'bg-indigo-50 text-indigo-600 border-indigo-100',
              desc: 'Organise daily tasks, priorities, deadlines, and conflict-free time blocks with previewable AI suggestions.',
            },
            {
              icon: Sparkles,
              title: 'DISCOVER',
              color: 'bg-sky-50 text-sky-600 border-sky-100',
              desc: 'Enter your available time (15m–2h) and mood to unlock tailored ideas across tech, fitness, creativity, learning, and entertainment.',
            },
            {
              icon: Telescope,
              title: 'EXPLORE',
              color: 'bg-rose-50 text-rose-600 border-rose-100',
              desc: 'Dive into creative micro-challenges, mini learning paths, and AI curiosity sparks on any topic you enter.',
            },
            {
              icon: SlidersHorizontal,
              title: 'PERSONALISE',
              color: 'bg-emerald-50 text-emerald-600 border-emerald-100',
              desc: 'Add any custom interest, set your free-time budget, and train recommendations with likes, saves, and feedback.',
            },
          ].map((mod) => {
            const Icon = mod.icon;
            return (
              <div
                key={mod.title}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card transition hover:-translate-y-0.5 hover:shadow-md"
              >
                <div
                  className={`mb-3 inline-flex h-10 w-10 items-center justify-center rounded-xl border ${mod.color}`}
                >
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="text-base font-bold text-slate-900">{mod.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-600">{mod.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="border-y border-slate-200/80 bg-white">
        <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
          <div className="mb-10 max-w-2xl">
            <span className="text-xs font-bold uppercase tracking-wider text-cyan-600">
              How It Works
            </span>
            <h2 className="mt-1 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
              From scattered to-dos to an intentional day in 3 steps
            </h2>
          </div>

          <div className="grid gap-6 md:grid-cols-3">
            {[
              {
                step: '01',
                title: 'Personalise Your Profile',
                desc: 'Complete quick onboarding with your goals, learning style, daily free time, and custom topics—from AI to skateboarding.',
              },
              {
                step: '02',
                title: 'Plan Your Anchor Blocks',
                desc: 'Add classes, deadlines, and tasks. Use deterministic free-slot detection or preview AI suggestions without losing control.',
              },
              {
                step: '03',
                title: 'Discover & Adapt',
                desc: 'Match spare minutes to meaningful activities, give quick feedback, and watch your recommendations get smarter every day.',
              },
            ].map((item) => (
              <div
                key={item.step}
                className="rounded-2xl border border-slate-200 bg-slate-50/70 p-6"
              >
                <span className="inline-flex rounded-lg bg-indigo-600 px-2.5 py-1 text-xs font-extrabold text-white">
                  Step {item.step}
                </span>
                <h3 className="mt-3 text-base font-bold text-slate-900">{item.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-600">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Benefits */}
      <section id="benefits" className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
        <div className="mb-10 max-w-2xl">
          <span className="text-xs font-bold uppercase tracking-wider text-emerald-600">
            Why DAYPILOT
          </span>
          <h2 className="mt-1 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
            Designed around how students & young adults actually live
          </h2>
        </div>

        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {[
            {
              icon: Target,
              title: 'Zero Doomscrolling',
              desc: 'Replace aimless 25-minute phone breaks with activities that fit your real clock and mood.',
            },
            {
              icon: Brain,
              title: 'Predictable AI Assist',
              desc: 'AI suggests schedules and subtasks—you always approve changes before anything hits your calendar.',
            },
            {
              icon: Layers,
              title: 'All-in-One Clarity',
              desc: 'Assignments, personal habits, hobby challenges, and learning goals live side by side.',
            },
            {
              icon: HeartHandshake,
              title: 'Truly Custom Interests',
              desc: 'Never boxed into fixed tags—add niche topics anytime and tune recommendation weights.',
            },
          ].map((b) => {
            const Icon = b.icon;
            return (
              <div key={b.title} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card">
                <Icon className="h-5 w-5 text-indigo-600" />
                <h3 className="mt-3 text-sm font-bold text-slate-900">{b.title}</h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">{b.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Bottom CTA */}
      <section className="border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-6 px-4 py-12 sm:flex-row sm:items-center sm:px-6">
          <div>
            <h3 className="text-xl font-extrabold text-slate-900">
              DAYPILOT — Your Day, Your Possibilities.
            </h3>
            <p className="mt-1 text-sm text-slate-600">
              Create your personalized profile or explore the starter workspace now.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <button
              onClick={() => onOpenAuth('register')}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-indigo-700"
            >
              Get Started
              <ArrowRight className="h-4 w-4" />
            </button>
            <button
              onClick={onTryDemo}
              disabled={demoBusy}
              className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-5 py-3 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:opacity-60"
            >
              {demoBusy ? 'Opening...' : 'Starter Preview'}
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
