import { AssumptionBadge, FactBadge } from './EpistemicBadge';
import type { Scenario } from '../types';

const weightColors: Record<string, string> = {
  hopeful: 'border-sky-400/40 bg-sky-500/10 text-sky-200',
  liberating: 'border-violet-400/40 bg-violet-500/10 text-violet-200',
  grounding: 'border-emerald-400/40 bg-emerald-500/10 text-emerald-200',
  bittersweet: 'border-amber-400/40 bg-amber-500/10 text-amber-200',
  challenging: 'border-rose-400/40 bg-rose-500/10 text-rose-200',
};

export function TimelineView({ scenario }: { scenario: Scenario }) {
  return (
    <div className="space-y-6">
      {/* Timeline Arc */}
      <div className="relative pl-6 sm:pl-8 space-y-5 before:content-[''] before:absolute before:left-2.5 sm:before:left-3 before:top-2 before:bottom-2 before:w-[2px] before:bg-gradient-to-b before:from-violet-500/70 before:via-sky-400/60 before:to-indigo-500/20">
        {scenario.events.map((ev) => (
          <div key={ev.id} className="relative">
            <span
              className={`absolute -left-[22px] sm:-left-[24px] top-1.5 h-3.5 w-3.5 rounded-full border-2 border-[#060913] ${
                ev.isMilestone
                  ? 'bg-gradient-to-br from-violet-400 to-sky-400 shadow-[0_0_12px_rgba(139,92,246,0.75)]'
                  : 'bg-slate-500'
              }`}
            />

            <div className="rounded-2xl bg-white/[0.03] border border-white/10 p-4 space-y-2 hover:border-violet-400/30 transition">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs text-sky-300 font-medium">
                    {ev.timeframeLabel}
                  </span>
                  <span className="text-slate-600">•</span>
                  <span className="text-[11px] uppercase tracking-wider text-slate-400">
                    {ev.category.replace('_', ' ')}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] border ${
                      weightColors[ev.emotionalWeight] || weightColors.bittersweet
                    }`}
                  >
                    {ev.emotionalWeight}
                  </span>
                  {ev.isAssumption ? <AssumptionBadge /> : <FactBadge />}
                </div>
              </div>

              <h4 className="text-base font-semibold text-white">{ev.title}</h4>
              <p className="text-sm text-slate-300 leading-relaxed">{ev.description}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Tradeoffs & Epistemic Breakdown */}
      <div className="grid md:grid-cols-3 gap-4">
        <div className="rounded-2xl bg-emerald-500/[0.04] border border-emerald-400/20 p-4 space-y-2">
          <h4 className="text-xs font-semibold uppercase tracking-wider text-emerald-300">
            Opportunities
          </h4>
          <ul className="space-y-1.5 text-xs text-slate-200 list-disc pl-4">
            {scenario.opportunities.map((o, i) => (
              <li key={i}>{o}</li>
            ))}
          </ul>
        </div>

        <div className="rounded-2xl bg-amber-500/[0.04] border border-amber-400/20 p-4 space-y-2">
          <h4 className="text-xs font-semibold uppercase tracking-wider text-amber-300">
            Difficulties
          </h4>
          <ul className="space-y-1.5 text-xs text-slate-200 list-disc pl-4">
            {scenario.difficulties.map((d, i) => (
              <li key={i}>{d}</li>
            ))}
          </ul>
        </div>

        <div className="rounded-2xl bg-rose-500/[0.04] border border-rose-400/20 p-4 space-y-2">
          <h4 className="text-xs font-semibold uppercase tracking-wider text-rose-300">
            Sacrifices
          </h4>
          <ul className="space-y-1.5 text-xs text-slate-200 list-disc pl-4">
            {scenario.sacrifices.map((s, i) => (
              <li key={i}>{s}</li>
            ))}
          </ul>
        </div>
      </div>

      <div className="grid sm:grid-cols-2 gap-4">
        <div className="rounded-2xl bg-white/[0.02] border border-white/10 p-4 space-y-2">
          <FactBadge />
          <ul className="space-y-1 text-xs text-slate-300">
            {scenario.knownFacts.map((f, i) => (
              <li key={i}>• {f}</li>
            ))}
          </ul>
        </div>
        <div className="rounded-2xl bg-white/[0.02] border border-white/10 p-4 space-y-2">
          <AssumptionBadge />
          <ul className="space-y-1 text-xs text-slate-300">
            {scenario.assumptions.map((a, i) => (
              <li key={i}>• {a}</li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
