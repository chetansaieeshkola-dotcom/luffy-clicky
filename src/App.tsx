import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type {
  Agent,
  Annotation,
  Chat,
  Message,
  MessageImage,
  SendTarget,
  Settings,
  View,
} from './types';
import { BUILTIN_AGENTS, TALK_SUGGESTIONS, buildSystemPrompt } from './lib/prompts';
import { streamChat, type AiConfig, type ApiMessage } from './lib/ai';
import { bridge, captureScreen, isDesktop, loadApiKey, saveApiKey } from './lib/desktop';
import { parseAssistant, plainText } from './lib/annotations';
import { speak, stopSpeaking } from './lib/speech';
import { buildDemoReply } from './lib/demo';
import {
  DEFAULT_SETTINGS,
  loadStore,
  makeBuiltinAgents,
  makeChat,
  saveStore,
  uid,
} from './lib/store';
import { Sidebar } from './components/Sidebar';
import { Conversation } from './components/Conversation';
import { AgentsView } from './components/AgentsView';
import { LogView } from './components/LogView';
import { SettingsView } from './components/SettingsView';
import { Overlay } from './components/Overlay';
import { LuffyAvatar } from './components/LuffyAvatar';

/** Converts chat history to the provider format. Only the newest screenshot is sent. */
function toHistory(prior: Message[], latest: Message): ApiMessage[] {
  const list = [...prior, latest].slice(-14);
  const out: ApiMessage[] = [];
  list.forEach((message, index) => {
    const isLatest = index === list.length - 1;
    if (message.role === 'assistant') {
      const clean = plainText(message.text).trim();
      if (clean) out.push({ role: 'assistant', content: clean.slice(0, 6000) });
      return;
    }
    if (isLatest && message.image?.dataUrl) {
      out.push({
        role: 'user',
        content: [
          { type: 'text', text: message.text },
          { type: 'image_url', image_url: { url: message.image.dataUrl } },
        ],
      });
    } else if (message.image) {
      out.push({ role: 'user', content: `${message.text}\n[The user shared a screenshot earlier. It is not attached now.]` });
    } else {
      out.push({ role: 'user', content: message.text });
    }
  });
  return out;
}

async function streamDemo(full: string, onDelta: (chunk: string) => void, signal: AbortSignal): Promise<void> {
  const size = 6;
  for (let i = 0; i < full.length; i += size) {
    if (signal.aborted) {
      const error = new Error('Aborted');
      error.name = 'AbortError';
      throw error;
    }
    onDelta(full.slice(i, i + size));
    await new Promise((resolve) => window.setTimeout(resolve, 14));
  }
}

export default function App() {
  const initial = useMemo(() => loadStore(), []);

  const [settings, setSettings] = useState<Settings>(initial.settings);
  const [chats, setChats] = useState<Chat[]>(initial.chats);
  const [agents, setAgents] = useState<Agent[]>(initial.agents);
  const [apiKey, setApiKey] = useState('');
  const [view, setView] = useState<View>('talk');
  const [activeChatId, setActiveChatId] = useState<string>(initial.chats[0]?.id ?? '');
  const [activeAgentId, setActiveAgentId] = useState<string>(initial.agents[0]?.id ?? '');
  const [busy, setBusy] = useState<Record<string, boolean>>({});
  const [browserOverlay, setBrowserOverlay] = useState<{ annotations: Annotation[]; key: number } | null>(null);
  const [pendingShot, setPendingShot] = useState<MessageImage | null>(null);
  const [voicePing, setVoicePing] = useState(0);
  const [toast, setToast] = useState('');
  const [appInfo, setAppInfo] = useState({
    isDesktop,
    hotkey: 'Alt + Shift + L',
    version: '1.0.0',
    platform: 'web',
  });

  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const apiKeyRef = useRef(apiKey);
  apiKeyRef.current = apiKey;
  const chatsRef = useRef(chats);
  chatsRef.current = chats;
  const agentsRef = useRef(agents);
  agentsRef.current = agents;
  const activeChatIdRef = useRef(activeChatId);
  activeChatIdRef.current = activeChatId;
  const activeAgentIdRef = useRef(activeAgentId);
  activeAgentIdRef.current = activeAgentId;
  const abortRef = useRef<Record<string, AbortController>>({});
  const toastTimerRef = useRef<number | null>(null);

  const notify = useCallback((message: string) => {
    setToast(message);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(''), 4200);
  }, []);

  // Load the API key and desktop info once.
  useEffect(() => {
    let alive = true;
    void loadApiKey().then((key) => {
      if (alive) {
        setApiKey(key);
        apiKeyRef.current = key;
      }
    });
    if (bridge) {
      void bridge
        .getAppInfo()
        .then((info) => {
          if (alive) setAppInfo(info);
        })
        .catch(() => undefined);
    }
    return () => {
      alive = false;
    };
  }, []);

  // Save chats, agents and settings to this device (screenshots are stripped in saveStore).
  useEffect(() => {
    const timer = window.setTimeout(() => saveStore({ settings, chats, agents }), 250);
    return () => window.clearTimeout(timer);
  }, [settings, chats, agents]);

  useEffect(() => {
    return () => {
      stopSpeaking();
      Object.values(abortRef.current).forEach((controller) => controller.abort());
    };
  }, []);

  const activeChat = chats.find((chat) => chat.id === activeChatId) ?? chats[0];
  const activeAgent = agents.find((agent) => agent.id === activeAgentId) ?? agents[0];
  const demoMode = !apiKey.trim() && settings.provider !== 'custom';

  useEffect(() => {
    if (!chats.some((chat) => chat.id === activeChatId)) {
      const fallback = chats[0];
      if (fallback) setActiveChatId(fallback.id);
    }
  }, [chats, activeChatId]);

  useEffect(() => {
    if (!agents.some((agent) => agent.id === activeAgentId)) {
      const fallback = agents[0];
      if (fallback) setActiveAgentId(fallback.id);
    }
  }, [agents, activeAgentId]);

  const updateChat = (chatId: string, updater: (chat: Chat) => Chat) => {
    setChats((prev) => prev.map((chat) => (chat.id === chatId ? updater(chat) : chat)));
  };

  const updateAgent = (agentId: string, updater: (agent: Agent) => Agent) => {
    setAgents((prev) => prev.map((agent) => (agent.id === agentId ? updater(agent) : agent)));
  };

  const showAnnotations = useCallback((annotations: Annotation[]) => {
    if (bridge) {
      void bridge.showOverlay({ annotations });
      return;
    }
    setBrowserOverlay({ annotations, key: Date.now() });
  }, []);

  const handleHotkey = useCallback(async () => {
    setView('talk');
    if (!activeChatIdRef.current) {
      const chat = makeChat();
      setChats((prev) => [chat, ...prev]);
      activeChatIdRef.current = chat.id;
      setActiveChatId(chat.id);
    }
    setPendingShot(null);
    setVoicePing((ping) => ping + 1);
    try {
      const shot = await captureScreen();
      setPendingShot({
        dataUrl: shot.dataUrl,
        width: shot.width,
        height: shot.height,
        label: 'Your screen · shared with the hotkey',
      });
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Screen capture failed.');
    }
  }, [notify]);

  useEffect(() => {
    if (!bridge) return undefined;
    return bridge.onHotkey(() => {
      void handleHotkey();
    });
  }, [handleHotkey]);

  const handleStop = useCallback((targetId: string) => {
    abortRef.current[targetId]?.abort();
    stopSpeaking();
  }, []);

  const handleSend = async (target: SendTarget, rawText: string, image?: MessageImage) => {
    const text = rawText.trim();
    if (!text && !image) return;

    const chat = target.kind === 'talk' ? chatsRef.current.find((item) => item.id === target.id) : undefined;
    const agent = target.kind === 'agent' ? agentsRef.current.find((item) => item.id === target.id) : undefined;
    if (target.kind === 'talk' && !chat) return;
    if (target.kind === 'agent' && !agent) return;

    const now = Date.now();
    const userMsg: Message = { id: uid('m'), role: 'user', text: text || 'Look at my screen.', time: now, image };
    const assistantId = uid('m');
    const placeholder: Message = { id: assistantId, role: 'assistant', text: '', time: now + 1 };
    const priorMessages = target.kind === 'talk' ? chat!.messages : agent!.messages;

    if (target.kind === 'talk') {
      updateChat(target.id, (item) => ({
        ...item,
        title: item.messages.length === 0 ? userMsg.text.slice(0, 40) : item.title,
        updatedAt: now,
        messages: [...item.messages, userMsg, placeholder],
      }));
    } else {
      updateAgent(target.id, (item) => ({ ...item, messages: [...item.messages, userMsg, placeholder] }));
    }

    setBusy((prev) => ({ ...prev, [target.id]: true }));

    const currentSettings = settingsRef.current;
    const key = apiKeyRef.current;
    const isDemo = !key.trim() && currentSettings.provider !== 'custom';

    const setAssistant = (updater: (message: Message) => Message) => {
      if (target.kind === 'talk') {
        updateChat(target.id, (item) => ({
          ...item,
          updatedAt: Date.now(),
          messages: item.messages.map((message) => (message.id === assistantId ? updater(message) : message)),
        }));
      } else {
        updateAgent(target.id, (item) => ({
          ...item,
          messages: item.messages.map((message) => (message.id === assistantId ? updater(message) : message)),
        }));
      }
    };

    const controller = new AbortController();
    abortRef.current[target.id] = controller;
    let raw = '';

    try {
      if (isDemo) {
        const demoText = buildDemoReply({
          text: userMsg.text,
          hasImage: !!image,
          agent: target.kind === 'agent' ? agent : undefined,
          userName: currentSettings.userName,
        });
        await streamDemo(
          demoText,
          (chunk) => {
            raw += chunk;
            setAssistant((message) => ({ ...message, text: raw }));
          },
          controller.signal,
        );
      } else {
        const system = buildSystemPrompt({
          settings: currentSettings,
          mode: target.kind === 'agent' ? 'agent' : 'talk',
          agent:
            target.kind === 'agent' && agent
              ? { name: agent.name, role: agent.role, prompt: agent.prompt, memory: agent.memory }
              : undefined,
          hasImage: !!image,
        });
        const config: AiConfig = {
          provider: currentSettings.provider,
          baseUrl: currentSettings.baseUrl,
          apiKey: key,
          model: currentSettings.model,
        };
        await streamChat({
          config,
          messages: [{ role: 'system', content: system }, ...toHistory(priorMessages, userMsg)],
          signal: controller.signal,
          onDelta: (delta) => {
            raw += delta;
            setAssistant((message) => ({ ...message, text: raw }));
          },
        });
      }
      delete abortRef.current[target.id];

      const parsed = parseAssistant(raw);
      setAssistant((message) => ({
        ...message,
        text: raw,
        annotations: parsed.annotations.length ? parsed.annotations : undefined,
        steps: parsed.steps.length ? parsed.steps : undefined,
      }));

      if (settingsRef.current.voiceReply && parsed.clean) {
        speak(parsed.clean, settingsRef.current.voiceRate);
      }
      if (parsed.annotations.length) {
        window.setTimeout(() => showAnnotations(parsed.annotations), 350);
      }
    } catch (err) {
      delete abortRef.current[target.id];
      const aborted = err instanceof Error && err.name === 'AbortError';
      if (aborted) {
        if (!raw) setAssistant((message) => ({ ...message, text: '*Stopped.*' }));
      } else {
        const message = err instanceof Error ? err.message : 'Something went wrong.';
        setAssistant((item) => ({ ...item, error: true, text: `Argh! ${message}` }));
      }
    } finally {
      setBusy((prev) => {
        const next = { ...prev };
        delete next[target.id];
        return next;
      });
    }
  };

  const selectView = (next: View) => {
    setView(next);
    if (next !== 'talk' && next !== 'agents') stopSpeaking();
  };

  const handleNewChat = () => {
    const chat = makeChat();
    setChats((prev) => [chat, ...prev]);
    setActiveChatId(chat.id);
    setPendingShot(null);
    setView('talk');
  };

  const handleSelectChat = (id: string) => {
    setActiveChatId(id);
    setView('talk');
  };

  const handleDeleteChat = (id: string) => {
    abortRef.current[id]?.abort();
    delete abortRef.current[id];
    const remaining = chatsRef.current.filter((chat) => chat.id !== id);
    const next = remaining.length ? remaining : [makeChat()];
    setChats(next);
    if (id === activeChatIdRef.current) setActiveChatId(next[0].id);
  };

  const handleCreateAgent = (config: { name: string; role: string; emoji: string; prompt: string }) => {
    const palette = ['#ff9a3d', '#5ad17a', '#b58cff', '#4da3ff', '#ffd23f', '#ff8fb1', '#4cc9c0'];
    const agent: Agent = {
      id: uid('agent'),
      name: config.name,
      role: config.role,
      emoji: config.emoji,
      prompt: config.prompt,
      color: palette[agentsRef.current.length % palette.length],
      createdAt: Date.now(),
      memory: '',
      messages: [],
    };
    setAgents((prev) => [...prev, agent]);
    setActiveAgentId(agent.id);
    notify(`${agent.name} joined your crew!`);
  };

  const handleDeleteAgent = (id: string) => {
    if (BUILTIN_AGENTS.some((builtin) => builtin.id === id)) return;
    abortRef.current[id]?.abort();
    delete abortRef.current[id];
    const next = agentsRef.current.filter((agent) => agent.id !== id);
    setAgents(next);
    if (activeAgentIdRef.current === id) setActiveAgentId(next[0]?.id ?? '');
  };

  const handleUpdateMemory = (id: string, memory: string) => {
    updateAgent(id, (agent) => ({ ...agent, memory }));
  };

  const handleClearAgentChat = (id: string) => {
    abortRef.current[id]?.abort();
    delete abortRef.current[id];
    updateAgent(id, (agent) => ({ ...agent, messages: [] }));
  };

  const handleSaveSettings = async (next: Settings, nextKey: string) => {
    setSettings(next);
    settingsRef.current = next;
    setApiKey(nextKey);
    apiKeyRef.current = nextKey;
    await saveApiKey(nextKey);
    notify('Settings saved. Your log pose is set!');
  };

  const handleClearAll = async () => {
    try {
      localStorage.removeItem('luffy-clicky:v1');
    } catch {
      // ignore storage errors
    }
    await saveApiKey('');
    Object.values(abortRef.current).forEach((controller) => controller.abort());
    abortRef.current = {};
    stopSpeaking();
    if (bridge) void bridge.hideOverlay();
    const freshAgents = makeBuiltinAgents();
    const freshChat = makeChat();
    setSettings({ ...DEFAULT_SETTINGS });
    setChats([freshChat]);
    setAgents(freshAgents);
    setApiKey('');
    apiKeyRef.current = '';
    setActiveChatId(freshChat.id);
    setActiveAgentId(freshAgents[0].id);
    setBrowserOverlay(null);
    setPendingShot(null);
    setView('talk');
  };

  const toggleVoice = () => setSettings((current) => ({ ...current, voiceReply: !current.voiceReply }));

  const readAloud = (text: string) => speak(text, settingsRef.current.voiceRate);

  const handleHotkeyChip = () => {
    if (appInfo.isDesktop) {
      notify(`Press ${appInfo.hotkey} anywhere to open Luffy, grab a screenshot and start talking.`);
    } else {
      notify('The global hotkey works in the desktop app. In this browser preview, use the mic and the buttons.');
    }
  };

  return (
    <div className="app">
      <header className="topbar">
        <button type="button" className="brand" onClick={() => selectView('talk')} aria-label="Luffy-clicky home">
          <LuffyAvatar size={48} className="brand-avatar" />
          <span className="brand-text">
            <span className="brand-name">Luffy-clicky</span>
            <span className="brand-tag">Your Straw Hat AI buddy on the desktop seas</span>
          </span>
        </button>

        <div className="topbar-actions">
          {demoMode && (
            <span className="pill pill-demo" title="No API key is set yet. Add one in Settings for real answers.">
              🧪 Demo mode
            </span>
          )}
          <button
            type="button"
            className={`chip-btn ${settings.voiceReply ? 'on' : ''}`}
            onClick={toggleVoice}
            title="Speak answers out loud"
            aria-pressed={settings.voiceReply}
          >
            {settings.voiceReply ? '🔊 Voice on' : '🔇 Voice off'}
          </button>
          <button type="button" className="hotkey-chip" onClick={handleHotkeyChip} title="Global hotkey">
            <span className="hotkey-label">Hotkey</span>
            <kbd>{appInfo.hotkey}</kbd>
          </button>
        </div>
      </header>

      <div className="app-body">
        <Sidebar
          view={view}
          onSelectView={selectView}
          chats={chats}
          activeChatId={activeChatId}
          onSelectChat={handleSelectChat}
          onNewChat={handleNewChat}
          onDeleteChat={handleDeleteChat}
        />

        <main className="main">
          {view === 'talk' && activeChat && (
            <Conversation
              key={activeChat.id}
              messages={activeChat.messages}
              busy={!!busy[activeChat.id]}
              onSend={(text, image) => {
                void handleSend({ kind: 'talk', id: activeChat.id }, text, image);
              }}
              onStop={() => handleStop(activeChat.id)}
              placeholder="Ask Luffy anything, or press See screen first…"
              settings={settings}
              apiKey={apiKey}
              voiceOn={settings.voiceReply}
              onToggleVoice={toggleVoice}
              onNotify={notify}
              pendingShot={pendingShot}
              onPendingShotUsed={() => setPendingShot(null)}
              voicePing={voicePing}
              emptyArt={
                <div className="hero-stack">
                  <div className="hero-ring">
                    <LuffyAvatar size={168} />
                  </div>
                  <span className="hero-sticker">👒 Captain · AI buddy</span>
                </div>
              }
              emptyTitle="Shishishi! I'm Luffy, your AI buddy."
              emptyText="Ask me anything, or show me your screen and I'll point the way. I can circle buttons, draw arrows and walk you through any app. Ask me to do something and I'll turn it into a task plan."
              emptySuggestions={TALK_SUGGESTIONS}
              onShowAnnotations={showAnnotations}
              onSpeak={readAloud}
              assistantName="Luffy"
            />
          )}

          {view === 'agents' && activeAgent && (
            <AgentsView
              agents={agents}
              activeAgentId={activeAgent.id}
              busy={!!busy[activeAgent.id]}
              settings={settings}
              apiKey={apiKey}
              voiceOn={settings.voiceReply}
              onToggleVoice={toggleVoice}
              onSelectAgent={setActiveAgentId}
              onCreateAgent={handleCreateAgent}
              onDeleteAgent={handleDeleteAgent}
              onUpdateMemory={handleUpdateMemory}
              onSend={(text, image) => {
                void handleSend({ kind: 'agent', id: activeAgent.id }, text, image);
              }}
              onStop={() => handleStop(activeAgent.id)}
              onNotify={notify}
              onShowAnnotations={showAnnotations}
              onSpeak={readAloud}
            />
          )}

          {view === 'log' && (
            <LogView
              chats={chats}
              agents={agents}
              onOpenChat={(id) => {
                setActiveChatId(id);
                setView('talk');
              }}
              onOpenAgent={(id) => {
                setActiveAgentId(id);
                setView('agents');
              }}
              onDeleteChat={handleDeleteChat}
              onClearAgentChat={handleClearAgentChat}
              onNotify={notify}
            />
          )}

          {view === 'settings' && (
            <SettingsView
              settings={settings}
              apiKey={apiKey}
              appInfo={appInfo}
              onSave={handleSaveSettings}
              onClearAll={handleClearAll}
              onNotify={notify}
            />
          )}
        </main>
      </div>

      {browserOverlay && !bridge && (
        <Overlay
          key={browserOverlay.key}
          annotations={browserOverlay.annotations}
          onClose={() => setBrowserOverlay(null)}
        />
      )}

      {toast && (
        <div className="toast" role="status">
          <span className="toast-hat" aria-hidden="true">👒</span>
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
}

