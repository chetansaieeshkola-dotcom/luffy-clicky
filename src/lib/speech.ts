import type { Settings } from '../types';
import { bridge } from './desktop';
import { PROVIDERS } from './ai';

let cachedVoices: SpeechSynthesisVoice[] = [];

export function refreshVoices(): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  cachedVoices = window.speechSynthesis.getVoices();
}

if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
  refreshVoices();
  window.speechSynthesis.onvoiceschanged = refreshVoices;
}

export function stopSpeaking(): void {
  try {
    window.speechSynthesis?.cancel();
  } catch {
    // speech is optional
  }
}

export function speak(text: string, rate = 1): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  const clean = text
    .replace(/```[\s\S]*?```/g, ' code block ')
    .replace(/[#*`>_|~]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!clean) return;

  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(clean.slice(0, 4000));
    if (!cachedVoices.length) refreshVoices();
    const preferred = [
      'Google UK English Male',
      'Microsoft Guy Online',
      'Microsoft Ryan Online',
      'Microsoft David Desktop',
      'Daniel',
      'Alex',
      'Fred',
    ];
    let voice: SpeechSynthesisVoice | undefined;
    for (const name of preferred) {
      voice = cachedVoices.find((v) => v.name === name);
      if (voice) break;
    }
    if (!voice) {
      voice =
        cachedVoices.find((v) => v.lang?.toLowerCase().startsWith('en') && /male|guy|george|daniel|david|alex|ryan/i.test(v.name)) ||
        cachedVoices.find((v) => v.lang?.toLowerCase().startsWith('en'));
    }
    if (voice) utterance.voice = voice;
    utterance.lang = voice?.lang || 'en-US';
    utterance.rate = Math.max(0.6, Math.min(1.6, 1.02 * rate));
    utterance.pitch = 1.12;
    utterance.volume = 1;
    window.speechSynthesis.speak(utterance);
  } catch {
    // speech is optional
  }
}

export interface DictationHandlers {
  onPartial: (text: string) => void;
  onFinal: (text: string) => void;
  onError: (message: string) => void;
  onEnd?: () => void;
}

export interface DictationController {
  stop: () => void;
}

export interface CloudDictation {
  baseUrl: string;
  apiKey: string;
  model: string;
}

export function hasNativeSpeech(): boolean {
  if (typeof window === 'undefined') return false;
  const w = window as unknown as { SpeechRecognition?: unknown; webkitSpeechRecognition?: unknown };
  return !!(w.SpeechRecognition || w.webkitSpeechRecognition);
}

export function sttModelFor(provider: Settings['provider']): string {
  const info = PROVIDERS[provider];
  return info.sttModel;
}

/** Voice input needs either browser speech recognition, or the desktop app with a Whisper-style endpoint. */
export function canDictate(settings: Settings): boolean {
  if (hasNativeSpeech()) return true;
  return !!bridge && !!sttModelFor(settings.provider);
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      resolve(result.slice(result.indexOf(',') + 1));
    };
    reader.onerror = () => reject(new Error('Could not read the recording.'));
    reader.readAsDataURL(blob);
  });
}

function cleanIpcError(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err);
  return raw.replace(/^Error invoking remote method '[^']+':\s*(Error:\s*)?/, '');
}

export async function startDictation(
  handlers: DictationHandlers,
  cloud?: CloudDictation | null,
): Promise<DictationController> {
  // Desktop app: record with MediaRecorder and send to the provider's transcription endpoint.
  const desktop = bridge;
  if (cloud && desktop) {
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      throw new Error('The microphone is blocked. Allow microphone access for Luffy-clicky and try again.');
    }

    const supportsWebm = typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported('audio/webm');
    const recorder = supportsWebm ? new MediaRecorder(stream, { mimeType: 'audio/webm' }) : new MediaRecorder(stream);
    const chunks: Blob[] = [];
    let cancelled = false;
    let finished = false;

    recorder.ondataavailable = (event) => {
      if (event.data && event.data.size > 0) chunks.push(event.data);
    };

    recorder.onstop = async () => {
      stream.getTracks().forEach((track) => track.stop());
      if (cancelled || finished) return;
      finished = true;
      if (!chunks.length) {
        handlers.onError('I did not hear anything. Try again.');
        handlers.onEnd?.();
        return;
      }
      handlers.onPartial('Writing down what you said...');
      try {
        const blob = new Blob(chunks, { type: recorder.mimeType || 'audio/webm' });
        const audioBase64 = await blobToBase64(blob);
        const text = await desktop.transcribe({
          baseUrl: cloud.baseUrl,
          apiKey: cloud.apiKey,
          model: cloud.model,
          audioBase64,
          mime: blob.type || 'audio/webm',
        });
        if (text && text.trim()) handlers.onFinal(text.trim());
        else handlers.onError('I did not catch any words. Try again.');
      } catch (err) {
        handlers.onError(cleanIpcError(err));
      }
      handlers.onEnd?.();
    };

    recorder.start();
    return {
      stop: () => {
        if (recorder.state !== 'inactive') recorder.stop();
      },
    };
  }

  // Browser: Web Speech API.
  const w = window as unknown as {
    SpeechRecognition?: new () => SpeechRecognitionLike;
    webkitSpeechRecognition?: new () => SpeechRecognitionLike;
  };
  const Recognition = w.SpeechRecognition || w.webkitSpeechRecognition;
  if (!Recognition) {
    throw new Error('Voice input is not available here. Type your message instead.');
  }

  const recognition = new Recognition();
  recognition.lang = 'en-US';
  recognition.interimResults = true;
  recognition.continuous = false;
  recognition.maxAlternatives = 1;

  let finalText = '';
  let ended = false;

  recognition.onresult = (event: SpeechRecognitionEventLike) => {
    let interim = '';
    for (let i = event.resultIndex; i < event.results.length; i += 1) {
      const result = event.results[i];
      if (result.isFinal) finalText += result[0].transcript;
      else interim += result[0].transcript;
    }
    const shown = (finalText + interim).trim();
    if (shown) handlers.onPartial(shown);
  };

  recognition.onerror = (event: { error?: string }) => {
    // "aborted" happens when the user stops listening on purpose; stay quiet.
    if (event.error === 'aborted') return;
    if (event.error === 'no-speech') {
      handlers.onError('I did not hear anything. Try again.');
    } else if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
      handlers.onError('The microphone is blocked. Allow microphone access and try again.');
    } else if (event.error === 'network') {
      handlers.onError('Browser voice input needs a network connection. In the desktop app, voice uses your AI provider instead.');
    } else {
      handlers.onError(`Voice input stopped (${event.error || 'unknown error'}).`);
    }
  };

  recognition.onend = () => {
    if (ended) return;
    ended = true;
    const text = finalText.trim();
    if (text) handlers.onFinal(text);
    handlers.onEnd?.();
  };

  try {
    recognition.start();
  } catch {
    throw new Error('Could not start the microphone. Try again.');
  }

  return {
    stop: () => {
      try {
        recognition.stop();
      } catch {
        // already stopped
      }
    },
  };
}

interface SpeechRecognitionResultLike {
  0: { transcript: string };
  isFinal: boolean;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}
