export interface SpeechSnapshot {
  supported: boolean;
  muted: boolean;
  speaking: boolean;
  lastText: string;
  lastEvent: string;
  speakCallCount: number;
  cancelCallCount: number;
}

export interface SpeakCallbacks {
  onStart?: () => void;
  onEnd?: () => void;
  onError?: () => void;
}

function getSynth(): SpeechSynthesis | null {
  if (typeof window === 'undefined') return null;
  if (!('speechSynthesis' in window) || typeof SpeechSynthesisUtterance === 'undefined') {
    return null;
  }
  return window.speechSynthesis;
}

export class SpeechEngine {
  private muted: boolean;
  private activeId = 0;
  private activeUtterance: SpeechSynthesisUtterance | null = null;
  private activeAudio: HTMLAudioElement | null = null;
  private lastText = '';
  private lastEvent = 'idle';
  private speaking = false;
  private speakCallCount = 0;
  private cancelCallCount = 0;
  private listener: ((snapshot: SpeechSnapshot) => void) | null = null;

  constructor(initialMuted = false) {
    this.muted = initialMuted;
  }

  public setListener(listener: ((snapshot: SpeechSnapshot) => void) | null): void {
    this.listener = listener;
  }

  public isSupported(): boolean {
    return getSynth() !== null;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (muted) {
      this.cancel('muted');
    } else {
      this.emit();
    }
  }

  public cancel(reason = 'cancelled'): void {
    this.activeId += 1;
    this.activeUtterance = null;
    if (this.activeAudio) {
      try {
        this.activeAudio.pause();
        this.activeAudio.currentTime = 0;
      } catch {
        // Ignore media stop errors.
      }
      this.activeAudio = null;
    }
    this.speaking = false;
    this.cancelCallCount += 1;
    this.lastEvent = reason;
    const synth = getSynth();
    if (synth) {
      try {
        synth.cancel();
      } catch {
        // Ignore browser-specific cancel errors on restricted mobile contexts.
      }
    }
    this.emit();
  }

  /**
   * Speaks text via an optional local audio recording (`audioSrc`) or falls back
   * to device speechSynthesis. Returns `true` if real audio/speech was started,
   * or `false` if muted/unsupported/unavailable (caller uses visual pacing).
   */
  public speak(text: string, callbacks: SpeakCallbacks = {}, audioSrc?: string): boolean {
    // Always cancel any existing audio/utterance first to prevent overlap.
    this.cancel('replaced');

    if (this.muted) {
      this.lastText = text;
      this.lastEvent = 'silent (muted)';
      this.emit();
      return false;
    }

    if (audioSrc && typeof Audio !== 'undefined') {
      const myId = ++this.activeId;
      try {
        const audio = new Audio(audioSrc);
        this.activeAudio = audio;
        this.lastText = text;
        this.lastEvent = 'loading clip';
        this.speakCallCount += 1;
        this.speaking = true;
        audio.onplay = () => {
          if (myId !== this.activeId) return;
          this.lastEvent = 'speaking (local clip)';
          this.emit();
          callbacks.onStart?.();
        };
        audio.onended = () => {
          if (myId !== this.activeId) return;
          this.speaking = false;
          this.activeAudio = null;
          this.lastEvent = 'ended';
          this.emit();
          callbacks.onEnd?.();
        };
        audio.onerror = () => {
          if (myId !== this.activeId) return;
          this.activeAudio = null;
          // Gracefully fall back to device speech synthesis if local clip is absent.
          this.speakWithSynth(text, callbacks);
        };
        const p = audio.play();
        if (p && typeof p.catch === 'function') {
          p.catch(() => {
            if (myId !== this.activeId) return;
            this.activeAudio = null;
            this.speakWithSynth(text, callbacks);
          });
        }
        this.emit();
        return true;
      } catch {
        this.activeAudio = null;
      }
    }

    return this.speakWithSynth(text, callbacks);
  }

  private speakWithSynth(text: string, callbacks: SpeakCallbacks = {}): boolean {
    const synth = getSynth();
    if (!synth) {
      this.lastText = text;
      this.lastEvent = 'silent (speech unavailable)';
      this.emit();
      return false;
    }

    const myId = ++this.activeId;
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'en-IN';
    utterance.rate = 0.96;
    utterance.pitch = 1.0;

    // Prefer an English voice if available without delaying playback.
    try {
      const voices = synth.getVoices();
      const preferred =
        voices.find((v) => v.lang.toLowerCase() === 'en-in') ??
        voices.find((v) => v.lang.toLowerCase().startsWith('en-gb')) ??
        voices.find((v) => v.lang.toLowerCase().startsWith('en'));
      if (preferred) {
        utterance.voice = preferred;
      }
    } catch {
      // Safe to fall back to default device voice.
    }

    this.activeUtterance = utterance;
    this.lastText = text;
    this.lastEvent = 'queued';
    this.speakCallCount += 1;

    utterance.onstart = () => {
      if (myId !== this.activeId) return;
      this.speaking = true;
      this.lastEvent = 'speaking';
      this.emit();
      callbacks.onStart?.();
    };

    utterance.onend = () => {
      if (myId !== this.activeId) return;
      this.speaking = false;
      this.activeUtterance = null;
      this.lastEvent = 'ended';
      this.emit();
      callbacks.onEnd?.();
    };

    utterance.onerror = () => {
      if (myId !== this.activeId) return;
      this.speaking = false;
      this.activeUtterance = null;
      this.lastEvent = 'error (falling back to captions)';
      this.emit();
      callbacks.onError?.();
    };

    try {
      synth.speak(utterance);
      // Assume speaking started optimistically for responsive UI even if Safari delays onstart.
      this.speaking = true;
      this.emit();
      return true;
    } catch {
      this.speaking = false;
      this.activeUtterance = null;
      this.lastEvent = 'speak failed (silent fallback)';
      this.emit();
      return false;
    }
  }

  public getSnapshot(): SpeechSnapshot {
    return {
      supported: this.isSupported(),
      muted: this.muted,
      speaking: this.speaking && (this.activeUtterance !== null || this.activeAudio !== null),
      lastText: this.lastText,
      lastEvent: this.lastEvent,
      speakCallCount: this.speakCallCount,
      cancelCallCount: this.cancelCallCount,
    };
  }

  private emit(): void {
    this.listener?.(this.getSnapshot());
  }
}
