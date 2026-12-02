import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Bookmark,
  Clock,
  GitBranch,
  Mic,
  Radio,
  RefreshCw,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { AIStatusBanner, GenerationSourceBadge } from '../components/EpistemicBadge';
import { Layout } from '../components/Layout';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../lib/api';
import type { Exploration, Scenario } from '../types';

export function DashboardPage() {
  const { user } = useAuth();
  const [explorations, setExplorations] = useState<Exploration[]>([]);
  const [savedFutures, setSavedFutures] = useState<Scenario[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [searchQuery, setSearchQuery] = useState('');

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await apiRequest<{
        explorations: Exploration[];
        savedFutures: Scenario[];
      }>('/explorations');
      setExplorations(data.explorations);
      setSavedFutures(data.savedFutures);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  async function handleDeleteExploration(id: string, title: string) {
    if (!window.confirm(`Delete exploration "${title}" and all its branches, dialogues, and echoes?`)) {
      return;
    }
    try {
      await apiRequest(`/explorations/${id}`, { method: 'DELETE' });
      setExplorations((prev) => prev.filter((e) => e.id !== id));
      setSavedFutures((prev) => prev.filter((s) => s.explorationId !== id));
    } catch (err) {
      setError((err as Error).message);
    }
  }

  const filteredExplorations = explorations.filter((exp) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      exp.title.toLowerCase().includes(q) ||
      exp.decisionQuestion.toLowerCase().includes(q) ||
      exp.summary.toLowerCase().includes(q)
    );
  });

  const latestExploration = explorations[0];

  return (
    <Layout>
      <div className="mx-auto max-w-6xl px-4 sm:px-6 py-10 space-y-8">
        <AIStatusBanner />

        {/* Personalized Welcome Hero */}
        <section className="glass-panel rounded-3xl p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <p className="text-xs uppercase tracking-[0.2em] text-sky-300">
              Personal Observatory
            </p>
            <h1 className="font-display text-3xl sm:text-5xl text-white">
              Welcome back, {user?.profile.displayName}
            </h1>
            <p className="text-sm text-slate-300 leading-relaxed">
              {user?.profile.lifeStage
                ? `Navigating: ${user.profile.lifeStage}. `
                : ''}
              Speak a new crossroads into existence or step back inside an unwritten timeline.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Link
              to="/explore/new"
              className="inline-flex items-center gap-2 px-5 py-3 rounded-full text-sm font-semibold bg-gradient-to-r from-violet-600 to-sky-500 text-white shadow-lg shadow-violet-600/25 hover:brightness-110 transition"
            >
              <Mic className="h-4 w-4" />
              New Exploration
            </Link>
            {latestExploration && (
              <Link
                to={`/explorations/${latestExploration.id}`}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-full text-sm font-medium border border-white/15 bg-white/5 text-white hover:bg-white/10 transition"
              >
                Continue Latest
                <ArrowRight className="h-4 w-4 text-sky-300" />
              </Link>
            )}
          </div>
        </section>

        {error && (
          <div className="rounded-2xl border border-rose-400/30 bg-rose-500/10 p-4 flex items-center justify-between gap-3 text-sm text-rose-200">
            <span>{error}</span>
            <button
              type="button"
              onClick={loadDashboard}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-xs font-medium cursor-pointer"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Retry
            </button>
          </div>
        )}

        {/* Saved Futures */}
        {savedFutures.length > 0 && (
          <section className="space-y-4">
            <div className="flex items-center gap-2">
              <Bookmark className="h-4 w-4 text-violet-300" />
              <h2 className="font-display text-2xl text-white">Saved Futures</h2>
            </div>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {savedFutures.map((scenario) => (
                <Link
                  key={scenario.id}
                  to={`/explorations/${scenario.explorationId}?scenario=${scenario.id}`}
                  className="glass-panel glass-panel-hover rounded-2xl p-5 flex flex-col justify-between gap-3"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] uppercase tracking-wider text-sky-300">
                        {scenario.explorationTitle || 'Exploration'}
                      </span>
                      <Bookmark className="h-3.5 w-3.5 text-violet-300 fill-violet-300/40" />
                    </div>
                    <h3 className="text-base font-semibold text-white">{scenario.title}</h3>
                    <p className="text-xs text-slate-300 line-clamp-2">{scenario.tagline}</p>
                  </div>
                  <div className="flex items-center justify-between text-xs text-slate-400 pt-2 border-t border-white/10">
                    <span>{scenario.personaName}</span>
                    <span className="text-sky-300 inline-flex items-center gap-1">
                      Visit <ArrowRight className="h-3 w-3" />
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        )}

        {/* Previous Explorations */}
        <section className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h2 className="font-display text-2xl text-white">Your Explorations</h2>
            <div className="relative w-full sm:w-72">
              <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search dilemmas or futures…"
                className="w-full rounded-full bg-[#0a0f20] border border-white/15 pl-9 pr-4 py-2 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-violet-400"
              />
            </div>
          </div>

          {loading ? (
            <div className="grid md:grid-cols-2 gap-4">
              {[1, 2].map((i) => (
                <div key={i} className="glass-panel rounded-2xl p-6 h-44 animate-pulse" />
              ))}
            </div>
          ) : filteredExplorations.length === 0 ? (
            <div className="glass-panel rounded-3xl p-10 text-center space-y-4">
              <Sparkles className="h-8 w-8 text-violet-300 mx-auto" />
              <div className="space-y-1">
                <h3 className="text-lg font-semibold text-white">
                  {explorations.length === 0
                    ? 'No unwritten timelines explored yet'
                    : 'No matching explorations'}
                </h3>
                <p className="text-sm text-slate-400 max-w-md mx-auto">
                  {explorations.length === 0
                    ? 'Open the Voice Gateway, describe a real decision on your mind, and meet three hypothetical futures.'
                    : 'Try clearing your search query.'}
                </p>
              </div>
              {explorations.length === 0 && (
                <Link
                  to="/explore/new"
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-sm font-semibold bg-gradient-to-r from-violet-600 to-sky-500 text-white"
                >
                  <Mic className="h-4 w-4" />
                  Speak Your First Dilemma
                </Link>
              )}
            </div>
          ) : (
            <div className="grid md:grid-cols-2 gap-5">
              {filteredExplorations.map((exp) => (
                <div
                  key={exp.id}
                  className="glass-panel glass-panel-hover rounded-2xl p-6 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-2.5">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-2 mb-1.5">
                          <span className="px-2 py-0.5 rounded-full text-[11px] font-medium bg-sky-500/15 text-sky-200 border border-sky-400/25">
                            {exp.status === 'futures_generated'
                              ? 'Futures Ready'
                              : 'Dilemma Analyzed'}
                          </span>
                          <GenerationSourceBadge source={exp.generationSource} />
                        </div>
                        <h3 className="text-xl font-semibold text-white">{exp.title}</h3>
                      </div>

                      <button
                        type="button"
                        aria-label={`Delete ${exp.title}`}
                        onClick={() => handleDeleteExploration(exp.id, exp.title)}
                        className="p-2 rounded-lg text-slate-400 hover:text-rose-300 hover:bg-rose-500/10 transition cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>

                    <p className="text-sm text-violet-200/90 font-medium">
                      {exp.decisionQuestion}
                    </p>
                    <p className="text-xs text-slate-400 line-clamp-2">{exp.summary}</p>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-white/10">
                    <div className="flex items-center gap-3 text-xs text-slate-400">
                      <span className="inline-flex items-center gap-1">
                        <Sparkles className="h-3.5 w-3.5 text-violet-300" />
                        {exp.scenarioCount || 0} {(exp.scenarioCount || 0) === 1 ? 'future' : 'futures'}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <GitBranch className="h-3.5 w-3.5 text-sky-300" />
                        {exp.branchCount || 0} {(exp.branchCount || 0) === 1 ? 'branch' : 'branches'}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Radio className="h-3.5 w-3.5 text-amber-300" />
                        {exp.echoCount || 0} {(exp.echoCount || 0) === 1 ? 'echo' : 'echoes'}
                      </span>
                      <span className="hidden sm:inline-flex items-center gap-1">
                        <Clock className="h-3.5 w-3.5" />
                        {new Date(exp.updatedAt).toLocaleDateString()}
                      </span>
                    </div>

                    <Link
                      to={
                        exp.scenarioCount && exp.scenarioCount > 0
                          ? `/explorations/${exp.id}`
                          : `/explore/new?resume=${exp.id}`
                      }
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold bg-white/10 hover:bg-violet-500/25 text-white border border-white/10 transition"
                    >
                      Continue Exploring
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </Layout>
  );
}
