import { useEffect, useState } from 'react';
import { RefreshCw, Save, Scale, ShieldCheck, Sparkles } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiRequest, withRetry } from '../lib/api';
import type { Exploration, ReflectionMirror } from '../types';
import { GenerationSourceBadge } from './EpistemicBadge';

interface RegretMirrorProps {
  exploration: Exploration;
  reflection: ReflectionMirror | null;
  onReflectionUpdated: (r: ReflectionMirror) => void;
}

export function RegretMirror({
  exploration,
  reflection,
  onReflectionUpdated,
}: RegretMirrorProps) {
  const { localHeuristicOptIn } = useAuth();
  const [generating, setGenerating] = useState(false);
  const [savingNotes, setSavingNotes] = useState(false);
  const [notes, setNotes] = useState(reflection?.userNotes || '');
  const [savedFlag, setSavedFlag] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    setNotes(reflection?.userNotes || '');
  }, [reflection?.userNotes]);

  async function handleGenerateMirror() {
    setError('');
    setGenerating(true);
    try {
      const res = await withRetry(() =>
        apiRequest<{ reflection: ReflectionMirror }>(`/reflections/${exploration.id}/generate`, {
          method: 'POST',
          body: JSON.stringify({ allowLocalFallback: localHeuristicOptIn }),
        })
      );
      onReflectionUpdated(res.reflection);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setGenerating(false);
    }
  }

  async function handleSaveNotes() {
    setSavingNotes(true);
    setSavedFlag(false);
    setError('');
    try {
      await apiRequest(`/reflections/${exploration.id}/notes`, {
        method: 'PUT',
        body: JSON.stringify({ userNotes: notes }),
      });
      setSavedFlag(true);
      if (reflection) {
        onReflectionUpdated({ ...reflection, userNotes: notes });
      }
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSavingNotes(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="glass-panel rounded-3xl p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Scale className="h-5 w-5 text-violet-300" />
            <h3 className="font-display text-3xl text-white">Convergence &amp; Regret Mirror</h3>
            {reflection && <GenerationSourceBadge source={reflection.generationSource} />}
          </div>
          <p className="text-xs text-slate-400">
            A non-judgmental synthesis across all explored futures and branches. The choice remains wholly yours.
          </p>
        </div>

        <button
          type="button"
          onClick={handleGenerateMirror}
          disabled={generating}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-xs font-semibold bg-gradient-to-r from-violet-600 to-sky-500 text-white hover:brightness-110 transition disabled:opacity-60 cursor-pointer self-start"
        >
          {reflection ? <RefreshCw className="h-3.5 w-3.5" /> : <Sparkles className="h-3.5 w-3.5" />}
          {generating
            ? 'Synthesizing Mirror…'
            : reflection
              ? 'Refresh Mirror Across All Branches'
              : 'Open the Regret Mirror'}
        </button>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-400/30 bg-rose-500/10 p-3 text-sm text-rose-200">
          {error}
        </div>
      )}

      {reflection && reflection.sharedLessons.length > 0 ? (
        <div className="space-y-6">
          {reflection.emotionalResonance && (
            <div className="rounded-2xl border border-violet-400/25 bg-violet-500/10 p-5 text-sm text-violet-100 leading-relaxed">
              {reflection.emotionalResonance}
            </div>
          )}

          {/* Opportunities vs Sacrifices Comparison */}
          <div className="grid lg:grid-cols-2 gap-5">
            <div className="glass-panel rounded-3xl p-6 space-y-3">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-emerald-300">
                Compared Opportunities
              </h4>
              <div className="space-y-3">
                {reflection.comparedOpportunities.map((item, idx) => (
                  <div
                    key={idx}
                    className="rounded-2xl bg-white/[0.03] border border-white/10 p-4 space-y-1"
                  >
                    <p className="text-sm font-semibold text-white">{item.scenarioTitle}</p>
                    <p className="text-xs text-emerald-200">{item.coreGain}</p>
                    <p className="text-[11px] text-slate-400">
                      Requires: {item.conditionsRequired}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            <div className="glass-panel rounded-3xl p-6 space-y-3">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-rose-300">
                Compared Sacrifices
              </h4>
              <div className="space-y-3">
                {reflection.comparedSacrifices.map((item, idx) => (
                  <div
                    key={idx}
                    className="rounded-2xl bg-white/[0.03] border border-white/10 p-4 space-y-1"
                  >
                    <p className="text-sm font-semibold text-white">{item.scenarioTitle}</p>
                    <p className="text-xs text-rose-200">{item.coreCost}</p>
                    <p className="text-[11px] text-slate-400">
                      Carried by: {item.whoBearsIt}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="grid md:grid-cols-3 gap-5">
            <div className="glass-panel rounded-3xl p-5 space-y-2.5">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-sky-300">
                Shared Lessons
              </h4>
              <ul className="space-y-2 text-xs text-slate-200 list-disc pl-4">
                {reflection.sharedLessons.map((l, i) => (
                  <li key={i}>{l}</li>
                ))}
              </ul>
            </div>

            <div className="glass-panel rounded-3xl p-5 space-y-2.5">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-amber-300">
                Potential Regrets to Examine
              </h4>
              <ul className="space-y-2 text-xs text-slate-200 list-disc pl-4">
                {reflection.potentialRegrets.map((r, i) => (
                  <li key={i}>{r}</li>
                ))}
              </ul>
            </div>

            <div className="glass-panel rounded-3xl p-5 space-y-2.5">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-violet-300">
                Unresolved Questions
              </h4>
              <ul className="space-y-2 text-xs text-slate-200 list-disc pl-4">
                {reflection.unresolvedQuestions.map((q, i) => (
                  <li key={i}>{q}</li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      ) : (
        <div className="glass-panel rounded-3xl p-8 text-center space-y-3">
          <p className="text-sm text-slate-300">
            Click &ldquo;Open the Regret Mirror&rdquo; to compare shared lessons, sacrifices, potential regrets, and open questions across all your scenarios and branches.
          </p>
        </div>
      )}

      {/* Personal Reflection Journal */}
      <div className="glass-panel rounded-3xl p-6 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h4 className="font-display text-2xl text-white">Your Private Reflection</h4>
            <p className="text-xs text-slate-400">
              Saved directly to your exploration so you can return later and continue thinking.
            </p>
          </div>
          <div className="inline-flex items-center gap-1.5 text-[11px] text-slate-400">
            <ShieldCheck className="h-4 w-4 text-sky-300" />
            Agency stays with you
          </div>
        </div>

        <textarea
          rows={4}
          value={notes}
          onChange={(e) => {
            setNotes(e.target.value);
            setSavedFlag(false);
          }}
          placeholder="What surfaced as you listened to your future selves? What one small experiment could test your biggest assumption?"
          className="w-full rounded-2xl bg-[#070b18] border border-white/15 p-4 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-violet-400"
        />

        <div className="flex items-center justify-between gap-3">
          <span className="text-xs text-emerald-300">
            {savedFlag ? 'Reflection saved persistently.' : ''}
          </span>
          <button
            type="button"
            onClick={handleSaveNotes}
            disabled={savingNotes}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-xs font-semibold bg-white/10 hover:bg-violet-500/25 border border-white/15 text-white transition cursor-pointer"
          >
            <Save className="h-3.5 w-3.5" />
            {savingNotes ? 'Saving…' : 'Save Reflection'}
          </button>
        </div>
      </div>
    </div>
  );
}
