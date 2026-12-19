import type { ProviderId } from '../types';

export interface ProviderInfo {
  label: string;
  tagline: string;
  baseUrl: string;
  models: string[];
  sttModel: string;
  keyUrl: string;
}

export const PROVIDERS: Record<ProviderId, ProviderInfo> = {
  openrouter: {
    label: 'OpenRouter',
    tagline: 'One key for many models (Gemini, GPT, Claude and more).',
    baseUrl: 'https://openrouter.ai/api/v1',
    models: ['google/gemini-2.5-flash', 'google/gemini-2.5-pro', 'openai/gpt-4o-mini', 'openai/gpt-4o', 'anthropic/claude-sonnet-4'],
    sttModel: '',
    keyUrl: 'https://openrouter.ai/keys',
  },
  openai: {
    label: 'OpenAI',
    tagline: 'GPT models with vision and Whisper voice input.',
    baseUrl: 'https://api.openai.com/v1',
    models: ['gpt-4o-mini', 'gpt-4o', 'gpt-4.1-mini'],
    sttModel: 'whisper-1',
    keyUrl: 'https://platform.openai.com/api-keys',
  },
  groq: {
    label: 'Groq',
    tagline: 'Very fast open models with vision and Whisper voice input.',
    baseUrl: 'https://api.groq.com/openai/v1',
    models: ['meta-llama/llama-4-scout-17b-16e-instruct', 'meta-llama/llama-4-maverick-17b-128e-instruct', 'llama-3.3-70b-versatile'],
    sttModel: 'whisper-large-v3-turbo',
    keyUrl: 'https://console.groq.com/keys',
  },
  custom: {
    label: 'Custom / local (Ollama)',
    tagline: 'Any OpenAI-compatible server. For Ollama use http://localhost:11434/v1',
    baseUrl: 'http://localhost:11434/v1',
    models: ['llava', 'llama3.2-vision', 'qwen2.5vl', 'gpt-4o-mini'],
    sttModel: 'whisper-1',
    keyUrl: '',
  },
};

export interface AiConfig {
  provider: ProviderId;
  baseUrl: string;
  apiKey: string;
  model: string;
}

export type ApiContentPart =
  | { type: 'text'; text: string }
  | { type: 'image_url'; image_url: { url: string } };

export interface ApiMessage {
  role: 'system' | 'user' | 'assistant';
  content: string | ApiContentPart[];
}

function endpoint(baseUrl: string, path: string): string {
  return `${(baseUrl || '').trim().replace(/\/+$/, '')}/${path}`;
}

function headersFor(config: AiConfig): Record<string, string> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (config.apiKey.trim()) headers.Authorization = `Bearer ${config.apiKey.trim()}`;
  if (config.provider === 'openrouter') {
    headers['HTTP-Referer'] = 'https://luffy-clicky.local';
    headers['X-Title'] = 'Luffy-clicky';
  }
  return headers;
}

export function friendlyError(status: number, body: string): string {
  const detail = (body || '').replace(/\s+/g, ' ').trim().slice(0, 240);
  if (status === 401 || status === 403) {
    return 'The AI provider rejected the API key. Open Settings and check your key (and that it is active).';
  }
  if (status === 402) {
    return 'The AI provider says there is no credit left on this key. Add credit or pick another provider in Settings.';
  }
  if (status === 404) {
    return `The model or endpoint was not found. Check the model name and base URL in Settings.${detail ? ` (${detail})` : ''}`;
  }
  if (status === 429) {
    return 'The AI provider is rate-limiting this key right now. Wait a moment and try again, or choose another model in Settings.';
  }
  if (status >= 500) {
    return 'The AI provider had a server problem. Try again in a moment.';
  }
  return `The AI provider returned an error (${status}).${detail ? ` ${detail}` : ''}`;
}

export async function streamChat(opts: {
  config: AiConfig;
  messages: ApiMessage[];
  onDelta?: (text: string) => void;
  signal?: AbortSignal;
  maxTokens?: number;
}): Promise<string> {
  const { config, messages, onDelta, signal, maxTokens } = opts;
  if (!config.baseUrl.trim()) throw new Error('No API base URL is set. Open Settings to fix it.');
  if (!config.model.trim()) throw new Error('No model is set. Open Settings to pick one.');

  const body: Record<string, unknown> = {
    model: config.model.trim(),
    messages,
    stream: true,
    temperature: 0.7,
  };
  if (maxTokens) body.max_tokens = maxTokens;

  let res: Response;
  try {
    res = await fetch(endpoint(config.baseUrl, 'chat/completions'), {
      method: 'POST',
      headers: headersFor(config),
      body: JSON.stringify(body),
      signal,
    });
  } catch (err) {
    if ((err as Error)?.name === 'AbortError') throw err;
    throw new Error('Could not reach the AI provider. Check your internet connection and the base URL in Settings.');
  }

  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(friendlyError(res.status, text));
  }

  const contentType = res.headers.get('content-type') || '';
  if (!res.body || contentType.includes('application/json')) {
    const data = await res.json().catch(() => null);
    const content = data?.choices?.[0]?.message?.content;
    const text = typeof content === 'string' ? content : '';
    if (text && onDelta) onDelta(text);
    return text;
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let full = '';

  const handleLine = (line: string) => {
    const trimmed = line.trim();
    if (!trimmed.startsWith('data:')) return;
    const payload = trimmed.slice(5).trim();
    if (!payload || payload === '[DONE]') return;
    try {
      const json = JSON.parse(payload);
      const delta = json?.choices?.[0]?.delta?.content;
      let piece = '';
      if (typeof delta === 'string') piece = delta;
      else if (Array.isArray(delta)) {
        piece = delta.map((part: { text?: string }) => (typeof part?.text === 'string' ? part.text : '')).join('');
      }
      if (piece) {
        full += piece;
        onDelta?.(piece);
      }
      const errorMessage = json?.error?.message;
      if (errorMessage) throw new Error(String(errorMessage));
    } catch (err) {
      if (err instanceof SyntaxError) return;
      throw err;
    }
  };

  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split(/\r?\n/);
      buffer = lines.pop() ?? '';
      for (const line of lines) handleLine(line);
    }
    if (buffer.trim()) handleLine(buffer);
  } finally {
    try {
      reader.releaseLock();
    } catch {
      // ignore
    }
  }

  return full;
}

export async function testConnection(config: AiConfig): Promise<string> {
  let streamed = '';
  const text = await streamChat({
    config,
    messages: [{ role: 'user', content: 'Reply with exactly these four words: Ready to set sail!' }],
    onDelta: (piece) => {
      streamed += piece;
    },
    maxTokens: 24,
    signal: AbortSignal.timeout(45000),
  });
  return (text || streamed || '').trim();
}
