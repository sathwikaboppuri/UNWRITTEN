import React, { useEffect, useState } from 'react';
import { Pause, Play, Radio, RotateCcw, Sparkles } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiRequest, withRetry } from '../lib/api';
import { speakText, stopSpeaking } from '../lib/voice';
import type { EchoMessage, Scenario } from '../types';
import { GenerationSourceBadge } from './EpistemicBadge';

interface EchoPlayerProps {
  scenarios: Scenario[];
  echoes: EchoMessage[];
  activeScenarioId: string;
  onEchoCreated: (echo: EchoMessage) => void;
  onEchoPlayed: (echoId: string, playCount: number, lastPlayedAt: string) => void;
}

export function EchoPlayer({
  scenarios,
  echoes,
  activeScenarioId,
  onEchoCreated,
  onEchoPlayed,
}: EchoPlayerProps) {
  const { user, localHeuristicOptIn } = useAuth();
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [contextPrompt, setContextPrompt] = useState('');
  const [targetScenarioId, setTargetScenarioId] = useState(activeScenarioId || scenarios[0]?.id || '');
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (activeScenarioId) setTargetScenarioId(activeScenarioId);
  }, [activeScenarioId]);

  useEffect(() => {
    return () => stopSpeaking();
  }, []);

  async function handlePlay(echo: EchoMessage) {
    if (playingId === echo.id) {
      stopSpeaking();
      setPlayingId(null);
      return;
    }

    speakText({
      text: echo.transcript,
      pitch: echo.voicePitch,
      rate: echo.voiceRate,
      voiceName: user?.profile.voicePreference,
      onStart: () => setPlayingId(echo.id),
      onEnd: () => setPlayingId(null),
      onError: () => setPlayingId(null),
    });

    try {
      const res = await apiRequest<{ playCount: number; lastPlayedAt: string }>(
        `/echoes/${echo.id}/played`,
        { method: 'POST' }
      );
      onEchoPlayed(echo.id, res.playCount, res.lastPlayedAt);
    } catch {
      // non-fatal
    }
  }

  async function handleGenerateEcho(e: React.FormEvent) {
    e.preventDefault();
    if (!targetScenarioId) return;
    setError('');
    setGenerating(true);
    try {
      const res = await withRetry(() =>
        apiRequest<{ echo: EchoMessage }>('/echoes/generate', {
          method: 'POST',
          body: JSON.stringify({
            scenarioId: targetScenarioId,
            contextPrompt: contextPrompt.trim() || undefined,
            allowLocalFallback: localHeuristicOptIn,
          }),
        })
      );
      setContextPrompt('');
      onEchoCreated(res.echo);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setGenerating(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Generate New Echo */}
      <form onSubmit={handleGenerateEcho} className="glass-panel rounded-3xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-2xl text-white flex items-center gap-2">
              <Radio className="h-5 w-5 text-amber-300" />
              Request an Echo Voice Note
            </h3>
            <p className="text-xs text-slate-400">
              Receive an intimate spoken message from any alternate version of yourself.
            </p>
          </div>
        </div>

        {error && (
          <div className="rounded-xl border border-rose-400/30 bg-rose-500/10 p-3 text-xs text-rose-200">
            {error}
          </div>
        )}

        <div className="grid sm:grid-cols-3 gap-3">
          <select
            aria-label="Choose timeline for echo"
            value={targetScenarioId}
            onChange={(e) => setTargetScenarioId(e.target.value)}
            className="rounded-xl bg-[#070b18] border border-white/15 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-violet-400"
          >
            {scenarios.map((s) => (
              <option key={s.id} value={s.id}>
                {s.title}
              </option>
            ))}
          </select>

          <input
            type="text"
            value={contextPrompt}
            onChange={(e) => setContextPrompt(e.target.value)}
            placeholder="Optional moment (e.g., 'On a quiet Sunday in Year 3')"
            className="sm:col-span-2 rounded-xl bg-[#070b18] border border-white/15 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-violet-400"
          />
        </div>

        <button
          type="submit"
          disabled={generating}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-xs font-semibold bg-gradient-to-r from-violet-600 to-sky-500 text-white hover:brightness-110 transition disabled:opacity-60 cursor-pointer"
        >
          <Sparkles className="h-3.5 w-3.5" />
          {generating ? 'Synthesizing Echo…' : 'Receive New Echo'}
        </button>
      </form>

      {/* Echo List */}
      <div className="grid md:grid-cols-2 gap-5">
        {echoes.map((echo) => {
          const scenario = scenarios.find((s) => s.id === echo.scenarioId);
          const isPlaying = playingId === echo.id;
          return (
            <article
              key={echo.id}
              className="glass-panel rounded-3xl p-6 space-y-4 flex flex-col justify-between"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 mb-1">
                      <span className="px-2 py-0.5 rounded-full text-[11px] bg-amber-500/15 text-amber-200 border border-amber-400/30">
                        {echo.emotionalTone}
                      </span>
                      <GenerationSourceBadge source={echo.generationSource} />
                    </div>
                    <h4 className="text-lg font-semibold text-white">{echo.title}</h4>
                    <p className="text-xs text-sky-300">
                      From {scenario?.personaName || 'Alternate Self'}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => handlePlay(echo)}
                    aria-label={isPlaying ? `Pause ${echo.title}` : `Play ${echo.title}`}
                    className={`h-11 w-11 rounded-full flex items-center justify-center shrink-0 transition cursor-pointer ${
                      isPlaying
                        ? 'bg-amber-400 text-slate-950 shadow-lg shadow-amber-400/30'
                        : 'bg-gradient-to-br from-violet-600 to-sky-500 text-white hover:brightness-110'
                    }`}
                  >
                    {isPlaying ? <Pause className="h-5 w-5" /> : <Play className="h-5 w-5 ml-0.5" />}
                  </button>
                </div>

                {/* Animated Audio Bar Visualization */}
                <div className="flex items-center gap-1 h-8 px-3 rounded-xl bg-[#070b18] border border-white/10">
                  {Array.from({ length: 24 }).map((_, i) => (
                    <span
                      key={i}
                      className={`flex-1 rounded-full transition-all ${
                        isPlaying
                          ? 'bg-gradient-to-t from-violet-500 to-sky-300 animate-pulse'
                          : 'bg-slate-700'
                      }`}
                      style={{
                        height: isPlaying ? `${28 + ((i * 19) % 68)}%` : `${20 + ((i * 11) % 35)}%`,
                        animationDelay: `${i * 55}ms`,
                      }}
                    />
                  ))}
                  <span className="ml-2 font-mono text-[11px] text-slate-400">
                    0:{String(echo.durationSeconds).padStart(2, '0')}
                  </span>
                </div>

                <blockquote className="text-sm text-slate-200 leading-relaxed italic border-l-2 border-violet-400/40 pl-3">
                  &ldquo;{echo.transcript}&rdquo;
                </blockquote>
              </div>

              <div className="flex items-center justify-between text-xs text-slate-400 pt-2 border-t border-white/10">
                <span>Played {echo.playCount} time{echo.playCount === 1 ? '' : 's'}</span>
                <button
                  type="button"
                  onClick={() => handlePlay(echo)}
                  className="inline-flex items-center gap-1 text-sky-300 hover:text-white cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  {isPlaying ? 'Stop' : 'Replay'}
                </button>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
