import type { Agent, Chat, Message, Settings } from '../types';
import { BUILTIN_AGENTS, DEFAULT_CHAT_TITLE } from './prompts';
import { PROVIDERS } from './ai';

const STORAGE_KEY = 'luffy-clicky:v1';

export const DEFAULT_SETTINGS: Settings = {
  provider: 'openrouter',
  baseUrl: PROVIDERS.openrouter.baseUrl,
  model: PROVIDERS.openrouter.models[0],
  voiceReply: true,
  voiceRate: 1,
  memory: '',
  userName: '',
};

export function uid(prefix = 'id'): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export function makeBuiltinAgents(): Agent[] {
  const now = Date.now();
  return BUILTIN_AGENTS.map((config) => ({ ...config, createdAt: now, memory: '', messages: [] }));
}

export function makeChat(): Chat {
  const now = Date.now();
  return { id: uid('chat'), title: DEFAULT_CHAT_TITLE, createdAt: now, updatedAt: now, messages: [] };
}

export interface StoreData {
  settings: Settings;
  chats: Chat[];
  agents: Agent[];
}

/** Screenshots live only in memory. They are removed before anything is written to storage. */
function withoutScreenshots(messages: Message[]): Message[] {
  return messages.map((message) => {
    if (!message.image) return message;
    const copy = { ...message };
    delete copy.image;
    return copy;
  });
}

export function loadStore(): StoreData {
  const fallback: StoreData = {
    settings: { ...DEFAULT_SETTINGS },
    chats: [makeChat()],
    agents: makeBuiltinAgents(),
  };

  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<StoreData>;

    const settings: Settings = { ...DEFAULT_SETTINGS, ...(parsed.settings || {}) };
    if (!PROVIDERS[settings.provider]) settings.provider = 'openrouter';

    const chats: Chat[] = Array.isArray(parsed.chats) && parsed.chats.length
      ? parsed.chats.map((chat) => ({
          id: chat.id || uid('chat'),
          title: chat.title || DEFAULT_CHAT_TITLE,
          createdAt: chat.createdAt || Date.now(),
          updatedAt: chat.updatedAt || Date.now(),
          messages: Array.isArray(chat.messages) ? withoutScreenshots(chat.messages) : [],
        }))
      : [makeChat()];

    let agents: Agent[] = Array.isArray(parsed.agents) ? parsed.agents : [];
    for (const config of BUILTIN_AGENTS) {
      if (!agents.some((agent) => agent.id === config.id)) {
        agents.push({ ...config, createdAt: Date.now(), memory: '', messages: [] });
      }
    }
    agents = agents.map((agent) => ({
      ...agent,
      memory: agent.memory || '',
      messages: Array.isArray(agent.messages) ? withoutScreenshots(agent.messages) : [],
    }));

    return { settings, chats, agents };
  } catch {
    return fallback;
  }
}

export function saveStore(data: StoreData): void {
  try {
    const payload = {
      settings: data.settings,
      chats: data.chats.slice(0, 40).map((chat) => ({
        ...chat,
        messages: withoutScreenshots(chat.messages),
      })),
      agents: data.agents.map((agent) => ({
        ...agent,
        messages: withoutScreenshots(agent.messages),
      })),
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Storage can be full or blocked; the app keeps working for this session.
  }
}
