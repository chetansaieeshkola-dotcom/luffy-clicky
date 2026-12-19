import { useMemo, useState } from 'react';
import type { Agent, Chat } from '../types';
import { parseAssistant } from '../lib/annotations';

interface LogEntry {
  key: string;
  kind: 'talk' | 'agent';
  id: string;
  title: string;
  subtitle: string;
  icon: string;
  color: string;
  date: number;
  count: number;
  preview: string;
  searchText: string;
}

interface LogViewProps {
  chats: Chat[];
  agents: Agent[];
  onOpenChat: (id: string) => void;
  onOpenAgent: (id: string) => void;
  onDeleteChat: (id: string) => void;
  onClearAgentChat: (id: string) => void;
  onNotify: (message: string) => void;
}

function formatDate(timestamp: number): string {
  try {
    return new Date(timestamp).toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

export function LogView({ chats, agents, onOpenChat, onOpenAgent, onDeleteChat, onClearAgentChat, onNotify }: LogViewProps) {
  const [query, setQuery] = useState('');

  const entries = useMemo<LogEntry[]>(() => {
    const list: LogEntry[] = [];
    for (const chat of chats) {
      if (!chat.messages.length) continue;
      const last = chat.messages[chat.messages.length - 1];
      list.push({
        key: `chat-${chat.id}`,
        kind: 'talk',
        id: chat.id,
        title: chat.title,
        subtitle: 'Talk to Luffy',
        icon: '👒',
        color: '#ffc93c',
        date: chat.updatedAt,
        count: chat.messages.length,
        preview: parseAssistant(last.text).clean.replace(/\s+/g, ' ').slice(0, 170),
        searchText: `${chat.title} ${chat.messages.map((m) => parseAssistant(m.text).clean).join(' ')}`.toLowerCase(),
      });
    }
    for (const agent of agents) {
      if (!agent.messages.length) continue;
      const last = agent.messages[agent.messages.length - 1];
      list.push({
        key: `agent-${agent.id}`,
        kind: 'agent',
        id: agent.id,
        title: agent.name,
        subtitle: agent.role,
        icon: agent.emoji,
        color: agent.color,
        date: last.time,
        count: agent.messages.length,
        preview: parseAssistant(last.text).clean.replace(/\s+/g, ' ').slice(0, 170),
        searchText: `${agent.name} ${agent.role} ${agent.messages.map((m) => parseAssistant(m.text).clean).join(' ')}`.toLowerCase(),
      });
    }
    return list.sort((a, b) => b.date - a.date);
  }, [chats, agents]);

  const needle = query.trim().toLowerCase();
  const filtered = needle ? entries.filter((entry) => entry.searchText.includes(needle)) : entries;

  const openEntry = (entry: LogEntry) => {
    if (entry.kind === 'talk') onOpenChat(entry.id);
    else onOpenAgent(entry.id);
  };

  const removeEntry = (entry: LogEntry) => {
    if (entry.kind === 'talk') {
      if (window.confirm(`Throw the log "${entry.title}" overboard? This deletes that chat.`)) {
        onDeleteChat(entry.id);
        onNotify('Log entry thrown overboard.');
      }
    } else if (window.confirm(`Clear ${entry.title}'s chat? The agent and its memory stay.`)) {
      onClearAgentChat(entry.id);
      onNotify(`${entry.title}'s chat is clear.`);
    }
  };

  return (
    <div className="log-view">
      <div className="log-head">
        <div>
          <span className="kicker">Everything you have sailed through</span>
          <h2 className="view-title">Ship&apos;s Log</h2>
        </div>
        <div className="log-search">
          <span aria-hidden="true">🔍</span>
          <input
            className="input"
            placeholder="Search voyages, agents, words…"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            aria-label="Search the Ship's Log"
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="log-empty">
          <div className="log-empty-art" aria-hidden="true">📜</div>
          <h3>{entries.length === 0 ? 'The log book is empty.' : 'No voyages match that search.'}</h3>
          <p>
            {entries.length === 0
              ? 'Talk to Luffy or send a Nakama on a task. Every chat is written here, on this device only.'
              : 'Try another word, or clear the search box.'}
          </p>
        </div>
      ) : (
        <div className="log-list">
          {filtered.map((entry) => (
            <article key={entry.key} className="log-card">
              <div className="log-icon" style={{ background: entry.color }} aria-hidden="true">
                {entry.icon}
              </div>
              <div className="log-body">
                <div className="log-title-row">
                  <h3>{entry.title}</h3>
                  <span className="log-kind">{entry.subtitle}</span>
                </div>
                <p className="log-preview">{entry.preview || 'No text in this message.'}</p>
                <div className="log-meta">
                  <span>🕒 {formatDate(entry.date)}</span>
                  <span>💬 {entry.count} message{entry.count === 1 ? '' : 's'}</span>
                </div>
              </div>
              <div className="log-actions">
                <button type="button" className="btn btn-gold btn-small" onClick={() => openEntry(entry)}>
                  Open
                </button>
                <button type="button" className="btn btn-outline btn-small" onClick={() => removeEntry(entry)}>
                  🗑️ Delete
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
