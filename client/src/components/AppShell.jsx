import { useState } from 'react';
import {
  Compass,
  Plus,
  LogOut,
  Menu,
  X,
  Clock,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const NAV_ITEMS = [
  { id: 'dashboard', label: 'Dashboard' },
  { id: 'plan', label: 'PLAN' },
  { id: 'discover', label: 'DISCOVER' },
  { id: 'explore', label: 'EXPLORE' },
  { id: 'profile', label: 'Profile' },
  { id: 'settings', label: 'Settings' },
];

export function AppShell({
  activeTab,
  clock,
  onNavigate,
  onNewTask,
  onQuickDiscover,
  children,
}) {
  const { user, aiStatus, logout } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleNav = (id) => {
    onNavigate(id);
    setMobileMenuOpen(false);
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Top Horizontal Navigation Bar */}
      <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
          {/* Left: DAYPILOT Logo + Horizontal Nav */}
          <div className="flex items-center gap-6">
            <button
              onClick={() => handleNav('dashboard')}
              className="flex shrink-0 items-center gap-2.5 text-left focus:outline-none"
            >
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-white shadow-xs">
                <Compass className="h-4 w-4" />
              </div>
              <span className="text-base font-extrabold tracking-tight text-slate-900">
                DAYPILOT
              </span>
            </button>

            <div className="hidden h-5 w-px bg-slate-200 md:block" />

            {/* Desktop Horizontal Nav Links */}
            <nav className="hidden items-center gap-1 md:flex" aria-label="Primary navigation">
              {NAV_ITEMS.map((item) => {
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => handleNav(item.id)}
                    aria-current={active ? 'page' : undefined}
                    className={`relative rounded-lg px-3 py-1.5 text-sm font-semibold transition-colors ${
                      active
                        ? 'bg-indigo-50 text-indigo-700'
                        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                    }`}
                  >
                    {item.label}
                    {active && (
                      <span className="absolute inset-x-3 -bottom-[15px] h-0.5 rounded-full bg-indigo-600" />
                    )}
                  </button>
                );
              })}
            </nav>
          </div>

          {/* Right: Live Computer Clock, Quick Free Time, New Task & Account */}
          <div className="flex items-center gap-2.5">
            {/* Live Computer Clock Pill */}
            <div
              title={`System timezone: ${clock.timezone}`}
              className="hidden items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 lg:flex"
            >
              <Clock className="h-3.5 w-3.5 text-slate-400" />
              <span className="font-semibold tabular-nums text-slate-900">{clock.time12}</span>
              {clock.tzShort && <span className="text-slate-400">{clock.tzShort}</span>}
            </div>

            {/* Quick Free Time Selector */}
            <div className="hidden items-center gap-0.5 rounded-lg border border-slate-200 bg-slate-50 p-0.5 xl:flex">
              <span className="px-2 text-[11px] font-medium text-slate-500">Free:</span>
              {[15, 30, 60].map((mins) => (
                <button
                  key={mins}
                  onClick={() => onQuickDiscover(mins)}
                  className="rounded-md px-2 py-1 text-xs font-semibold text-indigo-700 transition-colors hover:bg-white hover:shadow-2xs"
                >
                  {mins === 60 ? '1h' : `${mins}m`}
                </button>
              ))}
            </div>

            <button
              onClick={onNewTask}
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-indigo-700 sm:text-sm"
            >
              <Plus className="h-4 w-4" />
              <span className="hidden sm:inline">New Task</span>
            </button>

            <div className="hidden items-center gap-2 border-l border-slate-200 pl-2.5 md:flex">
              <button
                onClick={() => handleNav('profile')}
                title={`${user?.name} (${aiStatus?.configured ? 'Gemini Live' : 'Adaptive Mode'})`}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-indigo-50 text-xs font-bold text-indigo-700 ring-1 ring-indigo-200 transition-colors hover:bg-indigo-100"
              >
                {user?.name?.charAt(0)?.toUpperCase() || 'D'}
              </button>
              <button
                onClick={logout}
                title="Sign Out"
                className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-rose-600"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>

            {/* Mobile Menu Toggle */}
            <button
              onClick={() => setMobileMenuOpen((open) => !open)}
              className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50 md:hidden"
              aria-label="Toggle navigation menu"
            >
              {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {/* Compact Mobile Navigation Menu */}
        {mobileMenuOpen && (
          <div className="border-t border-slate-200 bg-white px-4 py-3 md:hidden">
            <div className="mb-3 flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600">
              <span>{clock.dateLabel}</span>
              <span className="font-semibold tabular-nums text-slate-900">
                {clock.time12} {clock.tzShort}
              </span>
            </div>
            <nav className="grid grid-cols-2 gap-1.5">
              {NAV_ITEMS.map((item) => {
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => handleNav(item.id)}
                    className={`rounded-lg px-3 py-2 text-left text-xs font-semibold transition-colors ${
                      active
                        ? 'bg-indigo-50 text-indigo-700 ring-1 ring-indigo-200'
                        : 'text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </nav>
            <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2.5 text-xs">
              <span className="font-medium text-slate-600">{user?.name}</span>
              <button
                onClick={logout}
                className="inline-flex items-center gap-1 font-semibold text-rose-600"
              >
                <LogOut className="h-3.5 w-3.5" /> Sign Out
              </button>
            </div>
          </div>
        )}
      </header>

      {/* Reorganised Full-Width Centered Workspace */}
      <main className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:py-8">
        {children}
      </main>
    </div>
  );
}
