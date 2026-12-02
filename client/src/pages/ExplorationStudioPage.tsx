import { useCallback, useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  Bookmark,
  GitBranch,
  Layers,
  MessageCircle,
  Radio,
  RefreshCw,
  Scale,
} from 'lucide-react';
import { BranchGraph } from '../components/BranchGraph';
import { EchoPlayer } from '../components/EchoPlayer';
import {
  AIStatusBanner,
  GenerationSourceBadge,
  HypotheticalNotice,
} from '../components/EpistemicBadge';
import { FutureSelfChat } from '../components/FutureSelfChat';
import { Layout } from '../components/Layout';
import { RegretMirror } from '../components/RegretMirror';
import { TimelineView } from '../components/TimelineView';
import { apiRequest } from '../lib/api';
import type { ExplorationBundle, RealityBranch, Scenario } from '../types';

type StudioTab = 'futures' | 'chat' | 'branches' | 'echoes' | 'mirror';

export function ExplorationStudioPage() {
  const { id } = useParams<{ id: string }>();
  const [searchParams, setSearchParams] = useSearchParams();

  const initialTab = (searchParams.get('tab') as StudioTab) || 'futures';
  const [tab, setTab] = useState<StudioTab>(initialTab);
  const [bundle, setBundle] = useState<ExplorationBundle | null>(null);
  const [activeScenarioId, setActiveScenarioId] = useState<string>(
    searchParams.get('scenario') || ''
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadBundle = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError('');
    try {
      const data = await apiRequest<ExplorationBundle>(`/explorations/${id}`);
      setBundle(data);
      setActiveScenarioId((prev) => {
        if (prev && data.scenarios.some((s) => s.id === prev)) return prev;
        return data.scenarios[0]?.id || '';
      });
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void loadBundle();
  }, [loadBundle]);

  function switchTab(nextTab: StudioTab, scenarioId?: string) {
    setTab(nextTab);
    const sid = scenarioId || activeScenarioId;
    if (scenarioId) setActiveScenarioId(scenarioId);
    const nextParams = new URLSearchParams();
    nextParams.set('tab', nextTab);
    if (sid) nextParams.set('scenario', sid);
    setSearchParams(nextParams, { replace: true });
  }

  async function toggleSaveScenario(scenario: Scenario) {
    if (!bundle) return;
    const nextSaved = !scenario.isSaved;
    try {
      await apiRequest(`/scenarios/${scenario.id}/save`, {
        method: 'PATCH',
        body: JSON.stringify({ isSaved: nextSaved }),
      });
      setBundle({
        ...bundle,
        scenarios: bundle.scenarios.map((s) =>
          s.id === scenario.id ? { ...s, isSaved: nextSaved } : s
        ),
      });
    } catch (err) {
      setError((err as Error).message);
    }
  }

  const activeScenario =
    bundle?.scenarios.find((s) => s.id === activeScenarioId) || bundle?.scenarios[0];

  const tabs: Array<{ id: StudioTab; label: string; icon: typeof Layers }> = [
    { id: 'futures', label: 'Parallel Lives', icon: Layers },
    { id: 'chat', label: 'Future Self', icon: MessageCircle },
    { id: 'branches', label: 'Reality Branches', icon: GitBranch },
    { id: 'echoes', label: 'Echoes', icon: Radio },
    { id: 'mirror', label: 'Regret Mirror', icon: Scale },
  ];

  return (
    <Layout>
      <div className="mx-auto max-w-7xl px-4 sm:px-6 py-8 space-y-6">
        <AIStatusBanner />

        {loading ? (
          <div className="glass-panel rounded-3xl p-12 text-center text-sm text-slate-400">
            Loading parallel timelines…
          </div>
        ) : error || !bundle ? (
          <div className="glass-panel rounded-3xl p-8 space-y-4 text-center">
            <p className="text-rose-200 text-sm">{error || 'Exploration could not be loaded.'}</p>
            <div className="flex justify-center gap-3">
              <button
                type="button"
                onClick={loadBundle}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs bg-white/10 text-white cursor-pointer"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Retry
              </button>
              <Link
                to="/dashboard"
                className="px-4 py-2 rounded-full text-xs border border-white/15 text-slate-300"
              >
                Back to Dashboard
              </Link>
            </div>
          </div>
        ) : (
          <>
            {/* Exploration Header */}
            <header className="glass-panel rounded-3xl p-6 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="space-y-1.5">
                  <Link
                    to="/dashboard"
                    className="inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-white transition"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    All Explorations
                  </Link>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <h1 className="font-display text-3xl sm:text-4xl text-white">
                      {bundle.exploration.title}
                    </h1>
                    <GenerationSourceBadge source={bundle.exploration.generationSource} />
                  </div>
                  <p className="text-sm text-violet-200">{bundle.exploration.decisionQuestion}</p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <span className="px-3 py-1 rounded-full text-xs border border-emerald-400/25 bg-emerald-500/10 text-emerald-200">
                    Saved Persistently
                  </span>
                </div>
              </div>

              {/* Navigation Tabs */}
              <div className="flex flex-wrap gap-2 pt-2 border-t border-white/10" role="tablist">
                {tabs.map((t) => {
                  const Icon = t.icon;
                  const active = tab === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => switchTab(t.id)}
                      className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs sm:text-sm font-medium transition cursor-pointer ${
                        active
                          ? 'bg-gradient-to-r from-violet-600 to-sky-500 text-white shadow-lg shadow-violet-600/25'
                          : 'bg-white/[0.04] text-slate-300 hover:text-white hover:bg-white/10 border border-white/10'
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                      {t.label}
                      {t.id === 'branches' && bundle.branches.length > 0 && (
                        <span className="px-1.5 py-0.5 rounded-full text-[10px] bg-black/30">
                          {bundle.branches.length}
                        </span>
                      )}
                      {t.id === 'echoes' && bundle.echoes.length > 0 && (
                        <span className="px-1.5 py-0.5 rounded-full text-[10px] bg-black/30">
                          {bundle.echoes.length}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </header>

            <HypotheticalNotice />

            {/* Scenario Selector Strip (for Futures, Chat, Echoes) */}
            {bundle.scenarios.length > 0 && (tab === 'futures' || tab === 'chat') && (
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {bundle.scenarios.map((sc, idx) => {
                  const isActive = sc.id === activeScenario?.id;
                  return (
                    <div
                      key={sc.id}
                      className={`rounded-2xl p-4 border transition cursor-pointer flex flex-col justify-between gap-3 ${
                        isActive
                          ? 'glass-panel border-sky-400/60 shadow-[0_0_28px_-10px_rgba(56,189,248,0.45)]'
                          : 'bg-[#0b1021]/70 border-white/10 hover:border-violet-400/40'
                      }`}
                      onClick={() => {
                        setActiveScenarioId(sc.id);
                        switchTab(tab, sc.id);
                      }}
                    >
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] uppercase tracking-wider font-semibold text-sky-300">
                            {sc.parentScenarioId ? 'Alternate Branch' : `Future ${idx + 1}`}
                          </span>
                          <button
                            type="button"
                            aria-label={sc.isSaved ? 'Remove from Saved Futures' : 'Save this future'}
                            onClick={(e) => {
                              e.stopPropagation();
                              void toggleSaveScenario(sc);
                            }}
                            className="p-1 rounded-md hover:bg-white/10 cursor-pointer"
                          >
                            <Bookmark
                              className={`h-4 w-4 ${
                                sc.isSaved
                                  ? 'text-violet-300 fill-violet-300'
                                  : 'text-slate-400'
                              }`}
                            />
                          </button>
                        </div>
                        <h2 className="text-lg font-semibold text-white">{sc.title}</h2>
                        <p className="text-xs text-slate-300 line-clamp-2">{sc.tagline}</p>
                      </div>

                      <div className="text-[11px] text-slate-400 pt-2 border-t border-white/10 flex items-center justify-between">
                        <span>{sc.horizonYears}-year arc</span>
                        <span className="text-violet-200">{sc.tone}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Tab Content */}
            {tab === 'futures' && activeScenario && (
              <div className="glass-panel rounded-3xl p-6 sm:p-8 space-y-6">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b border-white/10">
                  <div className="space-y-2 max-w-3xl">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="px-2.5 py-0.5 rounded-full text-[11px] bg-violet-500/20 text-violet-200 border border-violet-400/30">
                        {activeScenario.parentScenarioId ? 'Branched Timeline' : 'Parallel Life'}
                      </span>
                      <GenerationSourceBadge source={activeScenario.generationSource} />
                    </div>
                    <h2 className="font-display text-3xl sm:text-4xl text-white">
                      {activeScenario.title}
                    </h2>
                    <p className="text-sm text-sky-200">
                      <strong>Pivotal Choice:</strong> {activeScenario.pivotalChoice}
                    </p>
                    <p className="text-xs text-slate-300 leading-relaxed">
                      {activeScenario.personaBackstory}
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => switchTab('chat', activeScenario.id)}
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full text-xs font-semibold bg-gradient-to-r from-violet-600 to-sky-500 text-white hover:brightness-110 cursor-pointer"
                    >
                      <MessageCircle className="h-3.5 w-3.5" />
                      Meet Future Self
                    </button>
                    <button
                      type="button"
                      onClick={() => switchTab('branches', activeScenario.id)}
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full text-xs font-medium border border-white/15 bg-white/5 text-white hover:bg-white/10 cursor-pointer"
                    >
                      <GitBranch className="h-3.5 w-3.5 text-sky-300" />
                      Branch Timeline
                    </button>
                    <button
                      type="button"
                      onClick={() => switchTab('echoes', activeScenario.id)}
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full text-xs font-medium border border-white/15 bg-white/5 text-white hover:bg-white/10 cursor-pointer"
                    >
                      <Radio className="h-3.5 w-3.5 text-amber-300" />
                      Hear Echoes
                    </button>
                  </div>
                </div>

                <TimelineView scenario={activeScenario} />
              </div>
            )}

            {tab === 'chat' && activeScenario && (
              <FutureSelfChat scenario={activeScenario} />
            )}

            {tab === 'branches' && (
              <BranchGraph
                exploration={bundle.exploration}
                scenarios={bundle.scenarios}
                branches={bundle.branches}
                activeScenarioId={activeScenario?.id || ''}
                onSelectScenario={(sid) => switchTab('futures', sid)}
                onBranchCreated={(newBranch: RealityBranch, newScenario: Scenario) => {
                  setBundle((prev) =>
                    prev
                      ? {
                          ...prev,
                          branches: [...prev.branches, newBranch],
                          scenarios: [...prev.scenarios, newScenario],
                        }
                      : prev
                  );
                  setActiveScenarioId(newScenario.id);
                  void loadBundle();
                }}
              />
            )}

            {tab === 'echoes' && (
              <EchoPlayer
                scenarios={bundle.scenarios}
                echoes={bundle.echoes}
                activeScenarioId={activeScenario?.id || ''}
                onEchoCreated={(echo) =>
                  setBundle((prev) =>
                    prev ? { ...prev, echoes: [echo, ...prev.echoes] } : prev
                  )
                }
                onEchoPlayed={(echoId, playCount, lastPlayedAt) =>
                  setBundle((prev) =>
                    prev
                      ? {
                          ...prev,
                          echoes: prev.echoes.map((e) =>
                            e.id === echoId ? { ...e, playCount, lastPlayedAt } : e
                          ),
                        }
                      : prev
                  )
                }
              />
            )}

            {tab === 'mirror' && (
              <RegretMirror
                exploration={bundle.exploration}
                reflection={bundle.reflection}
                onReflectionUpdated={(r) =>
                  setBundle((prev) => (prev ? { ...prev, reflection: r } : prev))
                }
              />
            )}
          </>
        )}
      </div>
    </Layout>
  );
}
