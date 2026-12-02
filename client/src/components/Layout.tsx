import React, { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  Compass,
  LogOut,
  Menu,
  Mic,
  Settings,
  Sparkles,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { AtmosphericBackdrop } from './AtmosphericBackdrop';

export function Layout({ children }: { children: React.ReactNode }) {
  const { user, logout, systemStatus, localHeuristicOptIn } = useAuth();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  async function handleLogout() {
    await logout();
    navigate('/');
  }

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    `flex items-center gap-2 px-3 py-1.5 rounded-full text-sm whitespace-nowrap transition ${
      isActive
        ? 'bg-violet-500/20 text-white border border-violet-400/40'
        : 'text-slate-300 hover:text-white hover:bg-white/5 border border-transparent'
    }`;

  return (
    <div className="min-h-screen relative flex flex-col">
      <AtmosphericBackdrop />
      <header className="sticky top-0 z-40 border-b border-white/10 bg-[#060913]/72 backdrop-blur-xl">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <Link to={user ? '/dashboard' : '/'} className="flex items-center gap-3 group shrink-0">
            <div className="h-9 w-9 rounded-xl bg-gradient-to-br from-violet-500/80 to-sky-400/80 p-[1px] shadow-lg shadow-violet-500/20">
              <div className="h-full w-full rounded-[11px] bg-[#090d1c] flex items-center justify-center">
                <Sparkles className="h-4 w-4 text-sky-300 group-hover:scale-110 transition-transform" />
              </div>
            </div>
            <div>
              <span className="font-display text-xl font-semibold tracking-[0.14em] text-white block leading-none">
                UNWRITTEN
              </span>
              <span className="text-[10px] tracking-widest uppercase text-slate-400 hidden xl:block mt-0.5 whitespace-nowrap">
                Meet the lives you haven&apos;t lived
              </span>
            </div>
          </Link>

          {user && (
            <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-2">
              <NavLink to="/dashboard" className={navLinkClass}>
                <Compass className="h-4 w-4 text-sky-300" />
                Dashboard
              </NavLink>
              <NavLink to="/explore/new" className={navLinkClass}>
                <Mic className="h-4 w-4 text-violet-300" />
                Voice Gateway
              </NavLink>
              <NavLink to="/settings" className={navLinkClass}>
                <Settings className="h-4 w-4 text-slate-300" />
                Settings
              </NavLink>
            </nav>
          )}

          <div className="flex items-center gap-3">
            {systemStatus && (
              <Link
                to="/settings"
                title="View AI & service configuration"
                className={`hidden lg:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs whitespace-nowrap border ${
                  systemStatus.aiConfigured
                    ? 'border-emerald-400/30 bg-emerald-500/10 text-emerald-300'
                    : localHeuristicOptIn
                      ? 'border-amber-400/30 bg-amber-500/10 text-amber-200'
                      : 'border-rose-400/30 bg-rose-500/10 text-rose-200'
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    systemStatus.aiConfigured
                      ? 'bg-emerald-400'
                      : localHeuristicOptIn
                        ? 'bg-amber-400'
                        : 'bg-rose-400'
                  }`}
                />
                {systemStatus.aiConfigured
                  ? `AI: ${systemStatus.activeAIProvider}`
                  : localHeuristicOptIn
                    ? 'Local Heuristic Mode'
                    : 'AI Key Unconfigured'}
              </Link>
            )}

            {user ? (
              <div className="hidden md:flex items-center gap-3 shrink-0">
                <span className="text-sm text-slate-300 whitespace-nowrap">
                  {user.profile.displayName}
                </span>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap border border-white/10 text-slate-300 hover:text-white hover:border-white/25 transition cursor-pointer"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Sign out
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <Link
                  to="/auth/login"
                  className="px-3.5 py-1.5 rounded-full text-sm text-slate-300 hover:text-white transition"
                >
                  Sign in
                </Link>
                <Link
                  to="/auth/signup"
                  className="px-4 py-1.5 rounded-full text-sm font-medium bg-gradient-to-r from-violet-600 to-sky-500 text-white shadow-lg shadow-violet-600/25 hover:brightness-110 transition"
                >
                  Begin
                </Link>
              </div>
            )}

            {user && (
              <button
                type="button"
                aria-label="Toggle navigation menu"
                onClick={() => setMobileOpen((v) => !v)}
                className="md:hidden p-2 rounded-lg border border-white/10 text-slate-200"
              >
                {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
              </button>
            )}
          </div>
        </div>

        {user && mobileOpen && (
          <div className="md:hidden border-t border-white/10 bg-[#080c1a] px-4 py-3 flex flex-col gap-2">
            <NavLink to="/dashboard" onClick={() => setMobileOpen(false)} className={navLinkClass}>
              <Compass className="h-4 w-4 text-sky-300" />
              Dashboard
            </NavLink>
            <NavLink to="/explore/new" onClick={() => setMobileOpen(false)} className={navLinkClass}>
              <Mic className="h-4 w-4 text-violet-300" />
              Voice Gateway
            </NavLink>
            <NavLink to="/settings" onClick={() => setMobileOpen(false)} className={navLinkClass}>
              <Settings className="h-4 w-4 text-slate-300" />
              Settings
            </NavLink>
            <button
              type="button"
              onClick={handleLogout}
              className="flex items-center gap-2 px-3 py-1.5 rounded-full text-sm text-rose-300 hover:bg-rose-500/10 text-left"
            >
              <LogOut className="h-4 w-4" />
              Sign out ({user.profile.displayName})
            </button>
          </div>
        )}
      </header>

      <main className="flex-1">{children}</main>

      <footer className="border-t border-white/5 py-5 px-4 sm:px-48 text-center text-xs text-slate-500">
        UNWRITTEN explores hypothetical timelines for personal reflection — never predictions or prescriptions. You remain the author of your choices.
      </footer>
    </div>
  );
}
