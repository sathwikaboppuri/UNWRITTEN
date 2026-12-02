import { AlertTriangle, CheckCircle2, Info, Sparkles } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import type { GenerationSource } from '../types';

export function FactBadge() {
  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-emerald-500/15 text-emerald-300 border border-emerald-400/30">
      <CheckCircle2 className="h-3 w-3" />
      Known Fact
    </span>
  );
}

export function AssumptionBadge() {
  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-amber-500/15 text-amber-200 border border-amber-400/30">
      <Sparkles className="h-3 w-3" />
      Hypothetical Assumption
    </span>
  );
}

export function GenerationSourceBadge({ source }: { source: GenerationSource | string }) {
  if (source === 'gemini' || source === 'openai') {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-mono bg-violet-500/15 text-violet-200 border border-violet-400/30">
        AI · {source}
      </span>
    );
  }
  if (source === 'local_heuristic') {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-mono bg-amber-500/15 text-amber-200 border border-amber-400/30">
        Local Heuristic (No AI Key)
      </span>
    );
  }
  return null;
}

export function HypotheticalNotice() {
  return (
    <div className="flex items-start gap-2.5 rounded-xl border border-sky-400/20 bg-sky-500/5 px-3.5 py-2.5 text-xs text-slate-300">
      <Info className="h-4 w-4 text-sky-300 shrink-0 mt-0.5" />
      <p>
        <strong className="text-sky-200 font-medium">Reflective Simulation:</strong> Alternate futures shown here are hypothetical thought experiments—not predictions. Known facts from your dilemma are explicitly separated from generated assumptions.
      </p>
    </div>
  );
}

export function AIStatusBanner() {
  const { systemStatus, localHeuristicOptIn, setLocalHeuristicOptIn } = useAuth();

  if (!systemStatus || systemStatus.aiConfigured) {
    return null;
  }

  return (
    <div className="rounded-2xl border border-amber-400/30 bg-amber-500/10 p-4 text-sm text-amber-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <div className="flex items-start gap-3">
        <AlertTriangle className="h-5 w-5 text-amber-300 shrink-0 mt-0.5" />
        <div className="space-y-1">
          <p className="font-medium text-amber-100">
            Live AI provider is not configured on the server
          </p>
          <p className="text-xs text-amber-200/80">
            Add <code className="px-1 py-0.5 rounded bg-black/30">GEMINI_API_KEY</code> or{' '}
            <code className="px-1 py-0.5 rounded bg-black/30">OPENAI_API_KEY</code> to your root{' '}
            <code className="px-1 py-0.5 rounded bg-black/30">.env</code> file for real LLM synthesis.{' '}
            <Link to="/settings" className="underline hover:text-white">
              View config status
            </Link>
          </p>
        </div>
      </div>
      {systemStatus.allowLocalSynthesisFallback && (
        <button
          type="button"
          onClick={() => setLocalHeuristicOptIn(!localHeuristicOptIn)}
          className={`shrink-0 px-3.5 py-2 rounded-xl text-xs font-medium border transition cursor-pointer ${
            localHeuristicOptIn
              ? 'bg-amber-400/25 border-amber-300/60 text-white'
              : 'bg-black/30 border-amber-300/30 text-amber-100 hover:bg-amber-400/20'
          }`}
        >
          {localHeuristicOptIn
            ? 'Local Heuristic Mode Active ✓'
            : 'Enable Transparent Local Heuristic Mode'}
        </button>
      )}
    </div>
  );
}
