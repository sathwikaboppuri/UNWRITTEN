import { useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Mic,
  MicOff,
  RotateCcw,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  AIStatusBanner,
  AssumptionBadge,
  FactBadge,
  GenerationSourceBadge,
  HypotheticalNotice,
} from '../components/EpistemicBadge';
import { Layout } from '../components/Layout';
import { VoiceOrb } from '../components/VoiceOrb';
import { useAuth } from '../context/AuthContext';
import { ApiError, apiRequest, withRetry } from '../lib/api';
import {
  isSpeechRecognitionSupported,
  speakText,
  stopSpeaking,
  VoiceListenerSession,
} from '../lib/voice';
import type { Exploration, FollowUpAnswer } from '../types';

export function NewExplorationPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const resumeId = searchParams.get('resume');
  const { user, localHeuristicOptIn } = useAuth();

  const [transcript, setTranscript] = useState('');
  const [interimText, setInterimText] = useState('');
  const [listening, setListening] = useState(false);
  const [micLevel, setMicLevel] = useState(0);
  const [speaking, setSpeaking] = useState(false);
  const [voiceNotice, setVoiceNotice] = useState('');
  const [permissionDenied, setPermissionDenied] = useState(false);

  const [analyzing, setAnalyzing] = useState(false);
  const [generatingFutures, setGeneratingFutures] = useState(false);
  const [error, setError] = useState('');
  const [exploration, setExploration] = useState<Exploration | null>(null);
  const [answers, setAnswers] = useState<FollowUpAnswer[]>([]);
  const [activeAnswerVoiceIdx, setActiveAnswerVoiceIdx] = useState<number | null>(null);

  const listenerRef = useRef<VoiceListenerSession | null>(null);
  const sttSupported = isSpeechRecognitionSupported();

  useEffect(() => {
    return () => {
      listenerRef.current?.stop();
      stopSpeaking();
    };
  }, []);

  useEffect(() => {
    if (!resumeId) return;
    apiRequest<{ exploration: Exploration; scenarios: unknown[] }>(`/explorations/${resumeId}`)
      .then((bundle) => {
        if (bundle.scenarios.length > 0) {
          navigate(`/explorations/${resumeId}`, { replace: true });
          return;
        }
        setExploration(bundle.exploration);
        setTranscript(bundle.exploration.rawTranscript);
        setAnswers(
          bundle.exploration.followUpQuestions.map((q, idx) => ({
            question: q,
            answer: bundle.exploration.followUpAnswers[idx]?.answer || '',
          }))
        );
      })
      .catch((err) => setError((err as Error).message));
  }, [resumeId, navigate]);

  async function toggleMainListening() {
    if (listening) {
      listenerRef.current?.stop();
      setListening(false);
      setInterimText('');
      setMicLevel(0);
      return;
    }

    setVoiceNotice('');
    setPermissionDenied(false);
    stopSpeaking();
    setSpeaking(false);

    const session = new VoiceListenerSession();
    listenerRef.current = session;
    setActiveAnswerVoiceIdx(null);

    const started = await session.start(transcript, {
      onTranscript: (finalText, interim) => {
        setTranscript(finalText);
        setInterimText(interim);
      },
      onLevel: (lvl) => setMicLevel(lvl),
      onError: (msg, denied) => {
        setVoiceNotice(msg);
        if (denied) setPermissionDenied(true);
      },
      onStateChange: (isListening) => setListening(isListening),
    });

    if (!started) {
      setListening(false);
    }
  }

  async function toggleFollowUpListening(idx: number) {
    if (activeAnswerVoiceIdx === idx && listening) {
      listenerRef.current?.stop();
      setListening(false);
      setActiveAnswerVoiceIdx(null);
      setMicLevel(0);
      return;
    }

    setVoiceNotice('');
    stopSpeaking();
    const session = new VoiceListenerSession();
    listenerRef.current = session;
    setActiveAnswerVoiceIdx(idx);

    const currentAnswer = answers[idx]?.answer || '';
    const started = await session.start(currentAnswer, {
      onTranscript: (finalText, interim) => {
        setAnswers((prev) =>
          prev.map((item, i) =>
            i === idx ? { ...item, answer: [finalText, interim].filter(Boolean).join(' ') } : item
          )
        );
      },
      onLevel: (lvl) => setMicLevel(lvl),
      onError: (msg, denied) => {
        setVoiceNotice(msg);
        if (denied) setPermissionDenied(true);
      },
      onStateChange: (isListening) => {
        setListening(isListening);
        if (!isListening) setActiveAnswerVoiceIdx(null);
      },
    });

    if (!started) {
      setActiveAnswerVoiceIdx(null);
      setListening(false);
    }
  }

  function speakPrompt(text: string) {
    if (speaking) {
      stopSpeaking();
      setSpeaking(false);
      return;
    }
    speakText({
      text,
      voiceName: user?.profile.voicePreference,
      onStart: () => setSpeaking(true),
      onEnd: () => setSpeaking(false),
      onError: () => setSpeaking(false),
    });
  }

  async function handleAnalyzeDilemma() {
    listenerRef.current?.stop();
    setListening(false);
    const fullText = [transcript.trim(), interimText.trim()].filter(Boolean).join(' ');
    if (fullText.length < 15) {
      setError('Please describe your dilemma in at least a few sentences (via voice or text).');
      return;
    }

    setError('');
    setAnalyzing(true);
    try {
      const data = await withRetry(() =>
        apiRequest<{ exploration: Exploration }>('/explorations/analyze', {
          method: 'POST',
          body: JSON.stringify({
            transcript: fullText,
            allowLocalFallback: localHeuristicOptIn,
          }),
        })
      );

      setExploration(data.exploration);
      setAnswers(
        data.exploration.followUpQuestions.map((q) => ({
          question: q,
          answer: '',
        }))
      );

      const spokenSummary = `${data.exploration.summary} Here is what I heard as your core question: ${data.exploration.decisionQuestion}. Would you like to answer a quick follow-up question before I open three parallel futures?`;
      speakText({
        text: spokenSummary,
        voiceName: user?.profile.voicePreference,
        onStart: () => setSpeaking(true),
        onEnd: () => setSpeaking(false),
        onError: () => setSpeaking(false),
      });
    } catch (err) {
      if (err instanceof ApiError && err.code === 'AI_NOT_CONFIGURED') {
        setError(err.message);
      } else {
        setError((err as Error).message);
      }
    } finally {
      setAnalyzing(false);
    }
  }

  async function handleGenerateFutures() {
    if (!exploration) return;
    listenerRef.current?.stop();
    setListening(false);
    stopSpeaking();
    setSpeaking(false);
    setError('');
    setGeneratingFutures(true);

    try {
      await withRetry(() =>
        apiRequest(`/explorations/${exploration.id}/generate-futures`, {
          method: 'POST',
          body: JSON.stringify({
            followUpAnswers: answers,
            allowLocalFallback: localHeuristicOptIn,
          }),
        })
      );
      navigate(`/explorations/${exploration.id}`);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setGeneratingFutures(false);
    }
  }

  const orbMode = analyzing || generatingFutures
    ? 'thinking'
    : listening
      ? 'listening'
      : speaking
        ? 'speaking'
        : 'idle';

  return (
    <Layout>
      <div className="mx-auto max-w-5xl px-4 sm:px-6 py-10 space-y-6">
        <AIStatusBanner />

        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <p className="text-xs uppercase tracking-[0.2em] text-violet-300">
              Voice Gateway
            </p>
            <h1 className="font-display text-4xl sm:text-5xl text-white mt-1">
              {exploration ? exploration.title : 'Speak your crossroads'}
            </h1>
          </div>

          <button
            type="button"
            onClick={() =>
              speakPrompt(
                'Take a breath and describe the life decision weighing on you—what options you see, what excites you, what scares you, and any real constraints.'
              )
            }
            className="inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs font-medium border border-white/15 bg-white/5 text-slate-200 hover:bg-white/10 transition self-start cursor-pointer"
          >
            {speaking ? <VolumeX className="h-4 w-4 text-sky-300" /> : <Volume2 className="h-4 w-4 text-sky-300" />}
            {speaking ? 'Stop AI Voice' : 'Hear Prompt Aloud'}
          </button>
        </div>

        <HypotheticalNotice />

        {error && (
          <div className="rounded-2xl border border-rose-400/30 bg-rose-500/10 p-4 flex items-start justify-between gap-3 text-sm text-rose-200">
            <div className="flex items-start gap-2.5">
              <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
            <button
              type="button"
              onClick={exploration ? handleGenerateFutures : handleAnalyzeDilemma}
              className="shrink-0 inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-xs font-medium cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Retry
            </button>
          </div>
        )}

        {!exploration ? (
          <div className="glass-panel rounded-3xl p-6 sm:p-10 space-y-8">
            <div className="flex flex-col items-center text-center space-y-4">
              <VoiceOrb mode={orbMode} level={micLevel} size={200} />

              <div className="space-y-1">
                <p className="text-sm font-medium text-white">
                  {listening
                    ? 'Listening closely… speak naturally'
                    : analyzing
                      ? 'Mapping facts, goals, fears, and constraints…'
                      : 'Press the microphone to speak, or type below'}
                </p>
                <p className="text-xs text-slate-400">
                  {sttSupported
                    ? 'Live browser speech-to-text with real-time waveform & full text fallback.'
                    : 'Your browser does not expose Web SpeechRecognition — use the text editor below.'}
                </p>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={toggleMainListening}
                  disabled={!sttSupported || analyzing}
                  className={`inline-flex items-center gap-2 px-6 py-3 rounded-full text-sm font-semibold transition cursor-pointer disabled:opacity-40 ${
                    listening
                      ? 'bg-rose-500/20 border border-rose-400/50 text-rose-200 hover:bg-rose-500/30'
                      : 'bg-gradient-to-r from-violet-600 to-sky-500 text-white shadow-lg shadow-violet-600/25 hover:brightness-110'
                  }`}
                >
                  {listening ? (
                    <>
                      <MicOff className="h-4 w-4" />
                      Stop Listening
                    </>
                  ) : (
                    <>
                      <Mic className="h-4 w-4" />
                      Start Speaking
                    </>
                  )}
                </button>
              </div>

              {voiceNotice && (
                <div
                  className={`max-w-lg rounded-xl border px-4 py-2.5 text-xs ${
                    permissionDenied
                      ? 'border-amber-400/30 bg-amber-500/10 text-amber-200'
                      : 'border-sky-400/25 bg-sky-500/10 text-sky-200'
                  }`}
                >
                  {voiceNotice}
                </div>
              )}
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label htmlFor="dilemma-transcript" className="text-xs font-medium text-slate-300">
                  Dilemma Transcript &amp; Text Fallback
                </label>
                {interimText && (
                  <span className="text-xs text-sky-300 italic">Hearing: &ldquo;{interimText}&rdquo;</span>
                )}
              </div>
              <textarea
                id="dilemma-transcript"
                rows={6}
                value={transcript}
                onChange={(e) => setTranscript(e.target.value)}
                placeholder="Example: I've been offered a lead engineering role at an early-stage climate startup in Berlin, which excites me deeply—but taking it means leaving my stable job in Toronto and living far from my aging parents and long-term partner for at least two years..."
                className="w-full rounded-2xl bg-[#070b18] border border-white/15 p-4 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-violet-400 leading-relaxed"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4">
              <p className="text-xs text-slate-400">
                Include constraints, timelines, or people affected for richer parallel futures.
              </p>
              <button
                type="button"
                onClick={handleAnalyzeDilemma}
                disabled={analyzing}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-full text-sm font-semibold bg-gradient-to-r from-violet-600 to-sky-500 text-white shadow-lg shadow-violet-600/25 hover:brightness-110 transition disabled:opacity-60 cursor-pointer"
              >
                <Sparkles className="h-4 w-4" />
                {analyzing ? 'Extracting Structure…' : 'Analyze My Dilemma'}
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-6">
            {/* Structured Understanding Card */}
            <div className="glass-panel rounded-3xl p-6 sm:p-8 space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-emerald-300" />
                    <span className="text-xs uppercase tracking-wider text-emerald-300 font-medium">
                      Dilemma Mapped
                    </span>
                    <GenerationSourceBadge source={exploration.generationSource} />
                  </div>
                  <h2 className="font-display text-2xl sm:text-3xl text-white">
                    {exploration.decisionQuestion}
                  </h2>
                </div>

                <button
                  type="button"
                  onClick={() => speakPrompt(exploration.summary)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs border border-white/15 text-slate-200 hover:bg-white/10 cursor-pointer"
                >
                  <Volume2 className="h-3.5 w-3.5 text-sky-300" />
                  Speak Summary
                </button>
              </div>

              <p className="text-sm text-slate-300 leading-relaxed">{exploration.summary}</p>

              <div className="grid sm:grid-cols-2 gap-4">
                <div className="rounded-2xl bg-white/[0.03] border border-white/10 p-4 space-y-2">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-sky-300">
                    Goals &amp; Longings
                  </h3>
                  <ul className="space-y-1.5 text-sm text-slate-200 list-disc pl-4">
                    {exploration.goals.map((g, i) => (
                      <li key={i}>{g}</li>
                    ))}
                  </ul>
                </div>

                <div className="rounded-2xl bg-white/[0.03] border border-white/10 p-4 space-y-2">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-rose-300">
                    Fears &amp; Tensions
                  </h3>
                  <ul className="space-y-1.5 text-sm text-slate-200 list-disc pl-4">
                    {exploration.fears.map((f, i) => (
                      <li key={i}>{f}</li>
                    ))}
                  </ul>
                </div>

                <div className="rounded-2xl bg-white/[0.03] border border-white/10 p-4 space-y-2">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-violet-300">
                    Circumstances
                  </h3>
                  <ul className="space-y-1.5 text-sm text-slate-200 list-disc pl-4">
                    {exploration.circumstances.map((c, i) => (
                      <li key={i}>{c}</li>
                    ))}
                  </ul>
                </div>

                <div className="rounded-2xl bg-white/[0.03] border border-white/10 p-4 space-y-2">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-amber-300">
                    Real Constraints
                  </h3>
                  <ul className="space-y-1.5 text-sm text-slate-200 list-disc pl-4">
                    {exploration.constraints.map((c, i) => (
                      <li key={i}>{c}</li>
                    ))}
                  </ul>
                </div>
              </div>

              {/* Epistemic Separation: Known Facts vs Working Assumptions */}
              <div className="grid sm:grid-cols-2 gap-4 pt-2 border-t border-white/10">
                <div className="space-y-2">
                  <FactBadge />
                  <ul className="space-y-1.5 text-xs text-slate-300">
                    {exploration.knownFacts.map((fact, i) => (
                      <li key={i} className="rounded-lg bg-emerald-500/5 border border-emerald-400/15 px-3 py-2">
                        {fact}
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="space-y-2">
                  <AssumptionBadge />
                  <ul className="space-y-1.5 text-xs text-slate-300">
                    {exploration.assumptions.map((a, i) => (
                      <li key={i} className="rounded-lg bg-amber-500/5 border border-amber-400/15 px-3 py-2">
                        {a}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>

            {/* Follow-Up Questions */}
            <div className="glass-panel rounded-3xl p-6 sm:p-8 space-y-5">
              <div>
                <h2 className="font-display text-2xl text-white">
                  Clarifying Follow-Ups
                </h2>
                <p className="text-xs text-slate-400 mt-1">
                  Optional but helpful—answer by voice or text to sharpen your three hypothetical futures.
                </p>
              </div>

              <div className="space-y-4">
                {answers.map((item, idx) => (
                  <div
                    key={idx}
                    className="rounded-2xl bg-[#070b18]/80 border border-white/10 p-4 space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <p className="text-sm font-medium text-violet-100">{item.question}</p>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          aria-label={`Hear question ${idx + 1}`}
                          onClick={() => speakPrompt(item.question)}
                          className="p-1.5 rounded-lg border border-white/10 text-slate-300 hover:text-white cursor-pointer"
                        >
                          <Volume2 className="h-3.5 w-3.5" />
                        </button>
                        {sttSupported && (
                          <button
                            type="button"
                            aria-label={`Answer question ${idx + 1} by voice`}
                            onClick={() => toggleFollowUpListening(idx)}
                            className={`p-1.5 rounded-lg border cursor-pointer ${
                              activeAnswerVoiceIdx === idx && listening
                                ? 'border-rose-400/60 bg-rose-500/20 text-rose-200'
                                : 'border-white/10 text-sky-300 hover:bg-white/5'
                            }`}
                          >
                            {activeAnswerVoiceIdx === idx && listening ? (
                              <MicOff className="h-3.5 w-3.5" />
                            ) : (
                              <Mic className="h-3.5 w-3.5" />
                            )}
                          </button>
                        )}
                      </div>
                    </div>

                    <textarea
                      rows={2}
                      value={item.answer}
                      onChange={(e) =>
                        setAnswers((prev) =>
                          prev.map((a, i) => (i === idx ? { ...a, answer: e.target.value } : a))
                        )
                      }
                      placeholder="Speak or type your candid reflection…"
                      className="w-full rounded-xl bg-[#0b1021] border border-white/10 px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-violet-400"
                    />
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
                <button
                  type="button"
                  onClick={() => setExploration(null)}
                  className="px-4 py-2.5 rounded-full text-xs font-medium border border-white/15 text-slate-300 hover:text-white cursor-pointer"
                >
                  Start Over
                </button>

                <button
                  type="button"
                  onClick={handleGenerateFutures}
                  disabled={generatingFutures}
                  className="inline-flex items-center gap-2 px-7 py-3.5 rounded-full text-sm font-semibold bg-gradient-to-r from-violet-600 to-sky-500 text-white shadow-xl shadow-violet-600/30 hover:brightness-110 transition disabled:opacity-60 cursor-pointer"
                >
                  <Sparkles className="h-4 w-4" />
                  {generatingFutures
                    ? 'Synthesizing Three Parallel Lives…'
                    : 'Generate Three Parallel Lives'}
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </Layout>
  );
}
