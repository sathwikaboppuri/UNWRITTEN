/**
 * UNWRITTEN VoiceEngine
 * Browser-first speech recognition (Web Speech API), Web Audio microphone frequency
 * analyser, and SpeechSynthesis playback, structured behind clean provider methods so
 * real-time WebRTC/WebSocket voice APIs (Gemini Multimodal Live / OpenAI Realtime) can
 * be swapped in later without changing UI components.
 */

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionErrorEventLike {
  error: string;
}

interface SpeechRecognitionLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return win.SpeechRecognition || win.webkitSpeechRecognition || null;
}

export function isSpeechRecognitionSupported(): boolean {
  return typeof window !== 'undefined' && Boolean(getSpeechRecognitionCtor());
}

export function isSpeechSynthesisSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

export function getAvailableVoices(): SpeechSynthesisVoice[] {
  if (!isSpeechSynthesisSupported()) return [];
  return window.speechSynthesis.getVoices();
}

export interface VoiceListenCallbacks {
  onTranscript: (finalText: string, interimText: string) => void;
  onLevel?: (level: number) => void;
  onError: (message: string, permissionDenied?: boolean) => void;
  onStateChange?: (listening: boolean) => void;
}

export class VoiceListenerSession {
  private recognition: SpeechRecognitionLike | null = null;
  private stream: MediaStream | null = null;
  private audioCtx: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private rafId: number | null = null;
  private active = false;
  private accumulatedFinal = '';

  async start(initialText: string, callbacks: VoiceListenCallbacks): Promise<boolean> {
    this.stop();
    this.accumulatedFinal = initialText.trim();

    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      callbacks.onError(
        'Speech recognition is not supported in this browser. You can use the text input below seamlessly.',
        false
      );
      return false;
    }

    // Request mic stream for real-time soundwave visualization + explicit permission check
    if (navigator.mediaDevices?.getUserMedia) {
      try {
        this.stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        this.audioCtx = new AudioContext();
        const source = this.audioCtx.createMediaStreamSource(this.stream);
        this.analyser = this.audioCtx.createAnalyser();
        this.analyser.fftSize = 64;
        source.connect(this.analyser);
        this.pumpAudioLevel(callbacks.onLevel);
      } catch (err) {
        const name = (err as Error).name;
        if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
          callbacks.onError(
            'Microphone access was denied. Enable mic permissions in your browser or use the text fallback below.',
            true
          );
          return false;
        }
        // If audio analyser fails for another hardware reason, continue with recognition or report
      }
    }

    const recognition = new Ctor();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = 'en-US';
    this.recognition = recognition;
    this.active = true;
    callbacks.onStateChange?.(true);

    recognition.onresult = (event) => {
      let interim = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const res = event.results[i];
        const piece = res[0]?.transcript || '';
        if (res.isFinal) {
          this.accumulatedFinal = [this.accumulatedFinal, piece.trim()]
            .filter(Boolean)
            .join(' ');
        } else {
          interim += piece;
        }
      }
      callbacks.onTranscript(this.accumulatedFinal, interim.trim());
    };

    recognition.onerror = (ev) => {
      if (ev.error === 'not-allowed' || ev.error === 'service-not-allowed') {
        callbacks.onError(
          'Microphone permission is blocked. Allow microphone access or continue typing below.',
          true
        );
        this.stop();
        callbacks.onStateChange?.(false);
      } else if (ev.error !== 'aborted' && ev.error !== 'no-speech') {
        callbacks.onError(`Voice recognition issue (${ev.error}). Text input remains available.`, false);
      }
    };

    recognition.onend = () => {
      if (this.active) {
        try {
          recognition.start();
        } catch {
          this.stop();
          callbacks.onStateChange?.(false);
        }
      } else {
        callbacks.onStateChange?.(false);
      }
    };

    try {
      recognition.start();
      return true;
    } catch (err) {
      callbacks.onError(
        `Could not start voice listener: ${(err as Error).message}. Use text input instead.`,
        false
      );
      this.stop();
      callbacks.onStateChange?.(false);
      return false;
    }
  }

  private pumpAudioLevel(onLevel?: (level: number) => void) {
    if (!this.analyser || !onLevel) return;
    const data = new Uint8Array(this.analyser.frequencyBinCount);
    const tick = () => {
      if (!this.analyser || !this.active) return;
      this.analyser.getByteFrequencyData(data);
      let sum = 0;
      for (let i = 0; i < data.length; i++) sum += data[i];
      const avg = sum / data.length / 255;
      onLevel(Math.min(1, avg * 2.2));
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  stop() {
    this.active = false;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    if (this.recognition) {
      try {
        this.recognition.onend = null;
        this.recognition.stop();
      } catch {
        // ignore
      }
      this.recognition = null;
    }
    if (this.stream) {
      this.stream.getTracks().forEach((t) => t.stop());
      this.stream = null;
    }
    if (this.audioCtx) {
      this.audioCtx.close().catch(() => {});
      this.audioCtx = null;
    }
    this.analyser = null;
  }
}

export interface SpeakOptions {
  text: string;
  pitch?: number;
  rate?: number;
  voiceName?: string;
  onStart?: () => void;
  onEnd?: () => void;
  onError?: () => void;
}

export function stopSpeaking() {
  if (isSpeechSynthesisSupported()) {
    window.speechSynthesis.cancel();
  }
}

export function speakText(opts: SpeakOptions): boolean {
  if (!isSpeechSynthesisSupported()) {
    opts.onEnd?.();
    return false;
  }

  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(opts.text);
  utterance.pitch = opts.pitch ?? 1.0;
  utterance.rate = opts.rate ?? 0.95;

  const voices = window.speechSynthesis.getVoices();
  if (opts.voiceName && opts.voiceName !== 'default') {
    const chosen = voices.find((v) => v.name === opts.voiceName);
    if (chosen) utterance.voice = chosen;
  } else {
    const naturalEn =
      voices.find((v) => v.lang.startsWith('en') && /natural|neural|google|samantha|daniel/i.test(v.name)) ||
      voices.find((v) => v.lang.startsWith('en'));
    if (naturalEn) utterance.voice = naturalEn;
  }

  utterance.onstart = () => opts.onStart?.();
  utterance.onend = () => opts.onEnd?.();
  utterance.onerror = () => opts.onError?.();

  window.speechSynthesis.speak(utterance);
  return true;
}
