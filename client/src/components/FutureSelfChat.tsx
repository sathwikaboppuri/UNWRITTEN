import React, { useEffect, useRef, useState } from 'react';
import { Mic, MicOff, Send, Volume2, VolumeX } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiRequest, withRetry } from '../lib/api';
import {
  isSpeechRecognitionSupported,
  speakText,
  stopSpeaking,
  VoiceListenerSession,
} from '../lib/voice';
import type { Conversation, ConversationMessage, Scenario } from '../types';
import { GenerationSourceBadge } from './EpistemicBadge';
import { VoiceOrb } from './VoiceOrb';

export function FutureSelfChat({ scenario }: { scenario: Scenario }) {
  const { user, localHeuristicOptIn } = useAuth();
  const [conversation, setConversation] = useState<Conversation | null>(null);
  const [messages, setMessages] = useState<ConversationMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');

  const [input, setInput] = useState('');
  const [inputMode, setInputMode] = useState<'text' | 'voice'>('text');
  const [listening, setListening] = useState(false);
  const [micLevel, setMicLevel] = useState(0);
  const [speakingMsgId, setSpeakingMsgId] = useState<string | null>(null);
  const [autoSpeak, setAutoSpeak] = useState(true);

  const listenerRef = useRef<VoiceListenerSession | null>(null);
  const messagesContainerRef = useRef<HTMLDivElement | null>(null);
  const sttSupported = isSpeechRecognitionSupported();

  useEffect(() => {
    setLoading(true);
    setError('');
    stopSpeaking();
    setSpeakingMsgId(null);

    apiRequest<{ conversation: Conversation; messages: ConversationMessage[] }>(
      `/conversations/scenario/${scenario.id}`
    )
      .then((data) => {
        setConversation(data.conversation);
        setMessages(data.messages);
      })
      .catch((err) => setError((err as Error).message))
      .finally(() => setLoading(false));

    return () => {
      listenerRef.current?.stop();
      stopSpeaking();
    };
  }, [scenario.id]);

  useEffect(() => {
    const el = messagesContainerRef.current;
    if (!el) return;
    requestAnimationFrame(() => {
      el.scrollTop = el.scrollHeight;
    });
  }, [messages.length]);

  function speakMessage(msg: ConversationMessage) {
    if (speakingMsgId === msg.id) {
      stopSpeaking();
      setSpeakingMsgId(null);
      return;
    }

    const pitch = scenario.slotIndex === 1 ? 0.96 : scenario.slotIndex === 2 ? 1.02 : 1.0;
    const rate = scenario.slotIndex === 1 ? 0.94 : scenario.slotIndex === 2 ? 0.9 : 0.96;

    speakText({
      text: msg.content,
      pitch,
      rate,
      voiceName: user?.profile.voicePreference,
      onStart: () => setSpeakingMsgId(msg.id),
      onEnd: () => setSpeakingMsgId(null),
      onError: () => setSpeakingMsgId(null),
    });
  }

  async function toggleMic() {
    if (listening) {
      listenerRef.current?.stop();
      setListening(false);
      setMicLevel(0);
      return;
    }

    stopSpeaking();
    setSpeakingMsgId(null);
    setInputMode('voice');
    const session = new VoiceListenerSession();
    listenerRef.current = session;

    const ok = await session.start(input, {
      onTranscript: (finalText, interim) => {
        setInput([finalText, interim].filter(Boolean).join(' '));
      },
      onLevel: (lvl) => setMicLevel(lvl),
      onError: (msg) => setError(msg),
      onStateChange: (l) => setListening(l),
    });
    if (!ok) setListening(false);
  }

  async function handleSend(e?: React.FormEvent) {
    e?.preventDefault();
    if (!conversation || !input.trim() || sending) return;

    listenerRef.current?.stop();
    setListening(false);

    const text = input.trim();
    setInput('');
    setError('');
    setSending(true);

    try {
      const res = await withRetry(() =>
        apiRequest<{
          userMessage: ConversationMessage;
          replyMessage: ConversationMessage;
        }>(`/conversations/${conversation.id}/messages`, {
          method: 'POST',
          body: JSON.stringify({
            content: text,
            inputMode,
            allowLocalFallback: localHeuristicOptIn,
          }),
        })
      );

      setMessages((prev) => [...prev, res.userMessage, res.replyMessage]);
      setInputMode('text');
      if (autoSpeak) {
        speakMessage(res.replyMessage);
      }
    } catch (err) {
      setInput(text);
      setError((err as Error).message);
    } finally {
      setSending(false);
    }
  }

  const starterPrompts = [
    'What did Year 1 actually feel like day to day?',
    'What did you sacrifice that still stings?',
    'What surprised you most about choosing this path?',
  ];

  return (
    <div className="grid lg:grid-cols-12 gap-6">
      {/* Persona Context Sidebar */}
      <aside className="lg:col-span-4 glass-panel rounded-3xl p-6 space-y-5 h-fit">
        <div className="flex flex-col items-center text-center space-y-2">
          <VoiceOrb
            mode={sending ? 'thinking' : listening ? 'listening' : speakingMsgId ? 'speaking' : 'idle'}
            level={micLevel}
            size={140}
          />
          <h3 className="font-display text-2xl text-white">{scenario.personaName}</h3>
          <p className="text-xs text-sky-300">{scenario.personaVoiceStyle}</p>
        </div>

        <div className="space-y-2 text-xs text-slate-300 border-t border-white/10 pt-4">
          <p className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold">
            Timeline Memory
          </p>
          <p className="leading-relaxed">{scenario.personaBackstory}</p>
        </div>

        <div className="flex items-center justify-between text-xs border-t border-white/10 pt-4">
          <span className="text-slate-300">Auto-speak replies</span>
          <input
            type="checkbox"
            aria-label="Auto-speak future self replies"
            checked={autoSpeak}
            onChange={(e) => setAutoSpeak(e.target.checked)}
            className="h-4 w-4 accent-violet-500 cursor-pointer"
          />
        </div>

        <div className="space-y-2 border-t border-white/10 pt-4">
          <p className="text-[11px] uppercase tracking-wider text-slate-400">
            Conversation Starters
          </p>
          <div className="flex flex-col gap-1.5">
            {starterPrompts.map((prompt) => (
              <button
                key={prompt}
                type="button"
                onClick={() => setInput(prompt)}
                className="text-left text-xs px-3 py-2 rounded-xl bg-white/[0.04] hover:bg-violet-500/15 border border-white/10 text-slate-200 transition cursor-pointer"
              >
                {prompt}
              </button>
            ))}
          </div>
        </div>
      </aside>

      {/* Dialogue Stream */}
      <section className="lg:col-span-8 glass-panel rounded-3xl p-5 sm:p-6 flex flex-col min-h-[540px] max-h-[720px]">
        {error && (
          <div className="mb-3 rounded-xl border border-rose-400/30 bg-rose-500/10 p-3 text-xs text-rose-200">
            {error}
          </div>
        )}

        <div ref={messagesContainerRef} className="flex-1 overflow-y-auto space-y-4 pr-1">
          {loading ? (
            <div className="h-full flex items-center justify-center text-sm text-slate-400">
              Opening connection to {scenario.personaName}…
            </div>
          ) : (
            messages.map((msg) => {
              const isUser = msg.role === 'user';
              const isPlaying = speakingMsgId === msg.id;
              return (
                <div
                  key={msg.id}
                  className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
                >
                  <div
                    className={`max-w-[88%] rounded-2xl px-4 py-3 text-sm leading-relaxed space-y-2 ${
                      isUser
                        ? 'bg-gradient-to-br from-violet-600/80 to-indigo-600/80 text-white'
                        : 'bg-[#080d1d] border border-white/12 text-slate-100'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-3 text-[11px] text-slate-300/80">
                      <span className="font-medium">
                        {isUser ? user?.profile.displayName || 'You' : scenario.personaName}
                      </span>
                      <div className="flex items-center gap-2">
                        {!isUser && <GenerationSourceBadge source={msg.generationSource} />}
                        {!isUser && (
                          <button
                            type="button"
                            aria-label={isPlaying ? 'Stop speaking' : 'Listen to reply'}
                            onClick={() => speakMessage(msg)}
                            className="p-1 rounded-md hover:bg-white/10 text-sky-300 cursor-pointer"
                          >
                            {isPlaying ? (
                              <VolumeX className="h-3.5 w-3.5" />
                            ) : (
                              <Volume2 className="h-3.5 w-3.5" />
                            )}
                          </button>
                        )}
                      </div>
                    </div>
                    <p className="whitespace-pre-wrap">{msg.content}</p>
                  </div>
                </div>
              );
            })
          )}
        </div>

        <form onSubmit={handleSend} className="mt-4 pt-4 border-t border-white/10 flex items-end gap-2">
          {sttSupported && (
            <button
              type="button"
              onClick={toggleMic}
              aria-label={listening ? 'Stop voice input' : 'Speak message'}
              className={`shrink-0 p-3 rounded-2xl border transition cursor-pointer ${
                listening
                  ? 'border-rose-400/60 bg-rose-500/20 text-rose-200'
                  : 'border-white/15 bg-white/5 text-sky-300 hover:bg-white/10'
              }`}
            >
              {listening ? <MicOff className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
            </button>
          )}

          <textarea
            rows={2}
            value={input}
            onChange={(e) => {
              setInput(e.target.value);
              if (!listening) setInputMode('text');
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                void handleSend();
              }
            }}
            placeholder={`Ask ${scenario.personaName} anything… (or press mic to speak)`}
            className="flex-1 rounded-2xl bg-[#070b18] border border-white/15 px-4 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-violet-400 resize-none"
          />

          <button
            type="submit"
            disabled={sending || !input.trim()}
            aria-label="Send message"
            className="shrink-0 p-3 rounded-2xl bg-gradient-to-r from-violet-600 to-sky-500 text-white hover:brightness-110 transition disabled:opacity-50 cursor-pointer"
          >
            <Send className="h-5 w-5" />
          </button>
        </form>
      </section>
    </div>
  );
}
