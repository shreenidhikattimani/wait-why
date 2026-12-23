/**
 * Lightweight wrapper over the browser's built-in free Web SpeechRecognition API.
 * Never calls paid APIs; gracefully reports unsupported browsers (Firefox, etc.).
 */

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

function getCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as Record<string, unknown>;
  const ctor = w.SpeechRecognition ?? w.webkitSpeechRecognition;
  return typeof ctor === 'function' ? (ctor as SpeechRecognitionCtor) : null;
}

export function isVoiceInputSupported(): boolean {
  return getCtor() !== null;
}

export interface VoiceSession {
  stop: () => void;
}

export function startVoiceInput(callbacks: {
  onTranscript: (text: string) => void;
  onEnd: () => void;
  onError: (msg: string) => void;
}): VoiceSession | null {
  const Ctor = getCtor();
  if (!Ctor) {
    callbacks.onError('Voice input is not supported in this browser.');
    return null;
  }

  try {
    const rec = new Ctor();
    rec.lang = 'en-IN';
    rec.interimResults = false;
    rec.maxAlternatives = 1;

    rec.onresult = (event) => {
      const text = event.results?.[0]?.[0]?.transcript?.trim() ?? '';
      if (text) callbacks.onTranscript(text);
    };
    rec.onerror = (event) => {
      callbacks.onError(
        event.error === 'not-allowed'
          ? 'Microphone permission was denied.'
          : 'Could not hear clearly — try typing or tap again.',
      );
    };
    rec.onend = () => {
      callbacks.onEnd();
    };
    rec.start();
    return {
      stop: () => {
        try {
          rec.stop();
        } catch {
          // Ignore stop errors.
        }
      },
    };
  } catch {
    callbacks.onError('Could not start voice input.');
    return null;
  }
}
