import React, { useMemo, useState } from 'react';
import { GitBranch, Plus, Sparkles } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiRequest, withRetry } from '../lib/api';
import type { Exploration, RealityBranch, Scenario } from '../types';

interface BranchGraphProps {
  exploration: Exploration;
  scenarios: Scenario[];
  branches: RealityBranch[];
  activeScenarioId: string;
  onSelectScenario: (id: string) => void;
  onBranchCreated: (branch: RealityBranch, newScenario: Scenario) => void;
}

export function BranchGraph({
  exploration,
  scenarios,
  branches,
  activeScenarioId,
  onSelectScenario,
  onBranchCreated,
}: BranchGraphProps) {
  const { localHeuristicOptIn } = useAuth();
  const [sourceScenarioId, setSourceScenarioId] = useState(activeScenarioId || scenarios[0]?.id || '');
  const [forkPointEventId, setForkPointEventId] = useState<string>('');
  const [changedDecision, setChangedDecision] = useState('');
  const [rationale, setRationale] = useState('');
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState('');

  const selectedSource = scenarios.find((s) => s.id === sourceScenarioId) || scenarios[0];

  // Build hierarchical tree positions for SVG rendering
  const graphLayout = useMemo(() => {
    const roots = scenarios.filter((s) => !s.parentScenarioId);
    const childrenByParent = new Map<string, Scenario[]>();
    for (const s of scenarios) {
      if (s.parentScenarioId) {
        const list = childrenByParent.get(s.parentScenarioId) || [];
        list.push(s);
        childrenByParent.set(s.parentScenarioId, list);
      }
    }

    interface NodePos {
      id: string;
      label: string;
      sublabel: string;
      x: number;
      y: number;
      isRootDilemma?: boolean;
      isBranch?: boolean;
    }
    interface EdgePos {
      fromX: number;
      fromY: number;
      toX: number;
      toY: number;
      label?: string;
      isBranch?: boolean;
    }

    const nodes: NodePos[] = [];
    const edges: EdgePos[] = [];
    const width = 880;
    const rootX = width / 2;
    const rootY = 48;

    nodes.push({
      id: 'dilemma-root',
      label: exploration.title,
      sublabel: 'Present Crossroads',
      x: rootX,
      y: rootY,
      isRootDilemma: true,
    });

    const colSpacing = roots.length > 1 ? 260 : 0;
    const startX = rootX - ((roots.length - 1) * colSpacing) / 2;

    const placeChildren = (parent: Scenario, px: number, py: number, depth: number) => {
      const kids = childrenByParent.get(parent.id) || [];
      if (kids.length === 0) return;
      const spread = Math.max(150, 210 - depth * 25);
      const firstChildX = px - ((kids.length - 1) * spread) / 2;

      kids.forEach((child, idx) => {
        const cx = firstChildX + idx * spread;
        const cy = py + 125;
        const branchMeta = branches.find((b) => b.targetScenarioId === child.id);

        nodes.push({
          id: child.id,
          label: child.title,
          sublabel: 'Branched Reality',
          x: cx,
          y: cy,
          isBranch: true,
        });

        edges.push({
          fromX: px,
          fromY: py + 24,
          toX: cx,
          toY: cy - 24,
          label: branchMeta?.changedDecision,
          isBranch: true,
        });

        placeChildren(child, cx, cy, depth + 1);
      });
    };

    roots.forEach((sc, idx) => {
      const sx = startX + idx * colSpacing;
      const sy = 165;
      nodes.push({
        id: sc.id,
        label: sc.title,
        sublabel: `Parallel Path ${idx + 1}`,
        x: sx,
        y: sy,
      });
      edges.push({
        fromX: rootX,
        fromY: rootY + 24,
        toX: sx,
        toY: sy - 24,
      });
      placeChildren(sc, sx, sy, 1);
    });

    const maxY = nodes.reduce((m, n) => Math.max(m, n.y), 220) + 75;
    return { nodes, edges, width, height: maxY };
  }, [exploration.title, scenarios, branches]);

  async function handleCreateBranch(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedSource) return;
    setError('');
    setCreating(true);
    try {
      const res = await withRetry(() =>
        apiRequest<{ branch: RealityBranch; scenario: Scenario }>('/branches', {
          method: 'POST',
          body: JSON.stringify({
            explorationId: exploration.id,
            sourceScenarioId: selectedSource.id,
            forkPointEventId: forkPointEventId || null,
            changedDecision,
            rationale,
            allowLocalFallback: localHeuristicOptIn,
          }),
        })
      );
      setChangedDecision('');
      setRationale('');
      setForkPointEventId('');
      onBranchCreated(res.branch, res.scenario);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setCreating(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="glass-panel rounded-3xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-2xl text-white flex items-center gap-2">
              <GitBranch className="h-5 w-5 text-sky-300" />
              Reality Branch Map
            </h3>
            <p className="text-xs text-slate-400">
              Original timelines are never overwritten. Click any node to inspect its timeline, Future Self, or Echoes.
            </p>
          </div>
          <span className="text-xs font-mono text-slate-400">
            {scenarios.length} {scenarios.length === 1 ? 'timeline' : 'timelines'} • {branches.length}{' '}
            {branches.length === 1 ? 'fork' : 'forks'}
          </span>
        </div>

        <div className="w-full overflow-x-auto rounded-2xl bg-[#050811] border border-white/10 p-3">
          <svg
            viewBox={`0 0 ${graphLayout.width} ${graphLayout.height}`}
            className="w-full min-w-[660px] h-auto"
            role="img"
            aria-label="Visual tree of original parallel futures and alternate reality branches"
          >
            <defs>
              <linearGradient id="branchStroke" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#8b5cf6" />
                <stop offset="100%" stopColor="#38bdf8" />
              </linearGradient>
            </defs>

            {graphLayout.edges.map((edge, idx) => {
              const midY = (edge.fromY + edge.toY) / 2;
              const d = `M ${edge.fromX} ${edge.fromY} C ${edge.fromX} ${midY}, ${edge.toX} ${midY}, ${edge.toX} ${edge.toY}`;
              return (
                <g key={idx}>
                  <path
                    d={d}
                    fill="none"
                    stroke={edge.isBranch ? 'url(#branchStroke)' : 'rgba(148,163,184,0.32)'}
                    strokeWidth={edge.isBranch ? 2.4 : 1.6}
                    strokeDasharray={edge.isBranch ? '5 4' : undefined}
                  />
                  {edge.label && (
                    <text
                      x={(edge.fromX + edge.toX) / 2}
                      y={midY - 6}
                      textAnchor="middle"
                      fill="#bae6fd"
                      fontSize="10"
                    >
                      {edge.label.length > 34 ? `${edge.label.slice(0, 33)}…` : edge.label}
                    </text>
                  )}
                </g>
              );
            })}

            {graphLayout.nodes.map((node) => {
              const isSelected = node.id === activeScenarioId;
              const boxW = 205;
              const boxH = 50;
              return (
                <g
                  key={node.id}
                  transform={`translate(${node.x - boxW / 2}, ${node.y - boxH / 2})`}
                  onClick={() => {
                    if (!node.isRootDilemma) onSelectScenario(node.id);
                  }}
                  style={{ cursor: node.isRootDilemma ? 'default' : 'pointer' }}
                >
                  <rect
                    width={boxW}
                    height={boxH}
                    rx={14}
                    fill={
                      node.isRootDilemma
                        ? '#131b35'
                        : isSelected
                          ? '#1e1b4b'
                          : node.isBranch
                            ? '#0f172a'
                            : '#0b1021'
                    }
                    stroke={
                      isSelected
                        ? '#38bdf8'
                        : node.isBranch
                          ? '#a78bfa'
                          : 'rgba(148,163,184,0.28)'
                    }
                    strokeWidth={isSelected ? 2.2 : 1.2}
                  />
                  <text
                    x={boxW / 2}
                    y={20}
                    textAnchor="middle"
                    fill="#f8fafc"
                    fontSize="12"
                    fontWeight="600"
                  >
                    {node.label.length > 26 ? `${node.label.slice(0, 25)}…` : node.label}
                  </text>
                  <text
                    x={boxW / 2}
                    y={37}
                    textAnchor="middle"
                    fill={node.isBranch ? '#c4b5fd' : '#7dd3fc'}
                    fontSize="10"
                  >
                    {node.sublabel}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
      </div>

      {/* Fork Form */}
      <form onSubmit={handleCreateBranch} className="glass-panel rounded-3xl p-6 space-y-4">
        <div>
          <h3 className="font-display text-2xl text-white flex items-center gap-2">
            <Plus className="h-5 w-5 text-violet-300" />
            Create an Alternate Branch
          </h3>
          <p className="text-xs text-slate-400">
            Select a timeline and alter a pivotal decision. The original timeline remains intact.
          </p>
        </div>

        {error && (
          <div className="rounded-xl border border-rose-400/30 bg-rose-500/10 p-3 text-sm text-rose-200">
            {error}
          </div>
        )}

        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="branch-source" className="block text-xs font-medium text-slate-300 mb-1.5">
              Source Timeline to Fork
            </label>
            <select
              id="branch-source"
              value={selectedSource?.id || ''}
              onChange={(e) => {
                setSourceScenarioId(e.target.value);
                setForkPointEventId('');
              }}
              className="w-full rounded-xl bg-[#070b18] border border-white/15 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-violet-400"
            >
              {scenarios.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.parentScenarioId ? `↳ [Branch] ${s.title}` : s.title}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="branch-event" className="block text-xs font-medium text-slate-300 mb-1.5">
              Fork Point (Optional Milestone)
            </label>
            <select
              id="branch-event"
              value={forkPointEventId}
              onChange={(e) => setForkPointEventId(e.target.value)}
              className="w-full rounded-xl bg-[#070b18] border border-white/15 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-violet-400"
            >
              <option value="">Pivotal Choice (Day 0)</option>
              {selectedSource?.events.map((ev) => (
                <option key={ev.id} value={ev.id}>
                  {ev.timeframeLabel} — {ev.title}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label htmlFor="branch-decision" className="block text-xs font-medium text-slate-300 mb-1.5">
            Changed Decision
          </label>
          <input
            id="branch-decision"
            type="text"
            required
            minLength={5}
            value={changedDecision}
            onChange={(e) => setChangedDecision(e.target.value)}
            placeholder="e.g., Negotiate 6 months remote from Toronto before relocating to Berlin"
            className="w-full rounded-xl bg-[#070b18] border border-white/15 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-violet-400"
          />
        </div>

        <div>
          <label htmlFor="branch-rationale" className="block text-xs font-medium text-slate-300 mb-1.5">
            Why test this fork? (Optional)
          </label>
          <input
            id="branch-rationale"
            type="text"
            value={rationale}
            onChange={(e) => setRationale(e.target.value)}
            placeholder="e.g., Want to see if protecting family proximity changes year-three resilience"
            className="w-full rounded-xl bg-[#070b18] border border-white/15 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-violet-400"
          />
        </div>

        <button
          type="submit"
          disabled={creating}
          className="inline-flex items-center gap-2 px-6 py-3 rounded-full text-sm font-semibold bg-gradient-to-r from-violet-600 to-sky-500 text-white shadow-lg shadow-violet-600/25 hover:brightness-110 transition disabled:opacity-60 cursor-pointer"
        >
          <Sparkles className="h-4 w-4" />
          {creating ? 'Forking Reality…' : 'Generate Alternate Branch'}
        </button>
      </form>
    </div>
  );
}
