import { useEffect, useState } from 'react';
import type { Agent, Annotation, MessageImage, Settings } from '../types';
import { AGENT_EMOJIS, BUILTIN_AGENTS } from '../lib/prompts';
import { Conversation, type QuickAsk } from './Conversation';

const AGENT_SUGGESTIONS: QuickAsk[] = [
  {
    label: 'Plan my next task',
    prompt: 'Help me plan my next task. Ask me two quick questions, then give me a plan with clear steps.',
  },
  {
    label: 'Help me get unstuck',
    prompt: 'I am stuck on something. Ask me what it is, then help me find the next step.',
  },
  {
    label: 'Give me a quick win',
    prompt: 'Give me one useful task you can plan for me right now that takes under five minutes.',
  },
];

interface AgentsViewProps {
  agents: Agent[];
  activeAgentId: string;
  busy: boolean;
  settings: Settings;
  apiKey: string;
  voiceOn: boolean;
  onToggleVoice: () => void;
  onSelectAgent: (id: string) => void;
  onCreateAgent: (config: { name: string; role: string; emoji: string; prompt: string }) => void;
  onDeleteAgent: (id: string) => void;
  onUpdateMemory: (id: string, memory: string) => void;
  onSend: (text: string, image?: MessageImage) => void;
  onStop: () => void;
  onNotify: (message: string) => void;
  onShowAnnotations: (annotations: Annotation[]) => void;
  onSpeak: (text: string) => void;
}

export function AgentsView(props: AgentsViewProps) {
  const { agents, activeAgentId, onSelectAgent, onCreateAgent, onDeleteAgent, onUpdateMemory, onNotify } = props;
  const agent = agents.find((item) => item.id === activeAgentId) ?? agents[0];

  const [creating, setCreating] = useState(false);
  const [name, setName] = useState('');
  const [role, setRole] = useState('');
  const [emoji, setEmoji] = useState('🏴‍☠️');
  const [instructions, setInstructions] = useState('');
  const [memoryOpen, setMemoryOpen] = useState(false);
  const [memoryDraft, setMemoryDraft] = useState(agent?.memory ?? '');

  const agentId = agent?.id;
  useEffect(() => {
    setMemoryDraft(agent?.memory ?? '');
    setMemoryOpen(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [agentId]);

  if (!agent) return null;

  const submitCreate = () => {
    const cleanName = name.trim();
    if (!cleanName) return;
    const cleanRole = role.trim() || 'Crewmate';
    const extra = instructions.trim() || 'Bring your own style to every task, stay practical and keep answers short.';
    const prompt = `You are ${cleanName}, ${cleanRole} on the user's crew. ${extra}`;
    onCreateAgent({ name: cleanName, role: cleanRole, emoji: emoji || '🏴‍☠️', prompt });
    setName('');
    setRole('');
    setEmoji('🏴‍☠️');
    setInstructions('');
    setCreating(false);
  };

  return (
    <div className="agents-view">
      <aside className="roster">
        <div className="roster-head">
          <div>
            <span className="kicker">Your crew</span>
            <h2 className="panel-title">Nakama</h2>
          </div>
          <button type="button" className="btn btn-gold btn-small" onClick={() => setCreating((value) => !value)}>
            {creating ? 'Cancel' : '+ New'}
          </button>
        </div>

        {creating && (
          <form
            className="crew-form"
            onSubmit={(event) => {
              event.preventDefault();
              submitCreate();
            }}
          >
            <input
              className="input"
              placeholder="Name (e.g. Franky)"
              value={name}
              onChange={(event) => setName(event.target.value)}
              maxLength={24}
              autoFocus
              aria-label="Agent name"
            />
            <input
              className="input"
              placeholder="Role (e.g. Shipwright · builds & fixes)"
              value={role}
              onChange={(event) => setRole(event.target.value)}
              maxLength={48}
              aria-label="Agent role"
            />
            <div className="emoji-row" role="group" aria-label="Pick an emoji">
              {AGENT_EMOJIS.map((item) => (
                <button
                  type="button"
                  key={item}
                  className={`emoji-pick ${emoji === item ? 'active' : ''}`}
                  onClick={() => setEmoji(item)}
                  aria-label={`Use ${item}`}
                  aria-pressed={emoji === item}
                >
                  {item}
                </button>
              ))}
            </div>
            <textarea
              className="input"
              rows={3}
              placeholder="What is this nakama best at? (optional)"
              value={instructions}
              onChange={(event) => setInstructions(event.target.value)}
              aria-label="Agent instructions"
            />
            <button type="submit" className="btn btn-red w-full" disabled={!name.trim()}>
              Add to crew
            </button>
          </form>
        )}

        <div className="roster-list">
          {agents.map((item) => {
            const builtin = BUILTIN_AGENTS.some((config) => config.id === item.id);
            const active = item.id === agent.id;
            return (
              <div key={item.id} className={`roster-card ${active ? 'active' : ''}`}>
                <button
                  type="button"
                  className="roster-main"
                  onClick={() => onSelectAgent(item.id)}
                  aria-pressed={active}
                >
                  <span className="roster-emoji" style={{ background: item.color }} aria-hidden="true">
                    {item.emoji}
                  </span>
                  <span className="roster-text">
                    <strong>{item.name}</strong>
                    <small>{item.role}</small>
                  </span>
                  {item.messages.length > 0 && <span className="roster-count">{item.messages.length}</span>}
                </button>
                {!builtin && (
                  <button
                    type="button"
                    className="roster-delete"
                    title={`Remove ${item.name}`}
                    aria-label={`Remove ${item.name}`}
                    onClick={() => {
                      if (window.confirm(`Remove ${item.name} from your crew? This deletes its chat and memory.`)) {
                        onDeleteAgent(item.id);
                      }
                    }}
                  >
                    ✕
                  </button>
                )}
              </div>
            );
          })}
        </div>

        <p className="roster-note">
          Each nakama keeps its own chat and memory. Ask for a task and they plan it with a <strong>⛵ Set Sail</strong>{' '}
          button.
        </p>
      </aside>

      <section className="agent-main">
        <div className="agent-head">
          <div className="agent-head-id">
            <span className="agent-big-emoji" style={{ background: agent.color }} aria-hidden="true">
              {agent.emoji}
            </span>
            <div>
              <h2 className="agent-name">{agent.name}</h2>
              <span className="agent-role">{agent.role}</span>
            </div>
          </div>
          <button
            type="button"
            className={`btn btn-small ${memoryOpen ? 'btn-gold' : 'btn-outline'}`}
            onClick={() => {
              setMemoryOpen((value) => !value);
              setMemoryDraft(agent.memory);
            }}
          >
            🧠 Memory
          </button>
        </div>

        {memoryOpen && (
          <div className="memory-panel">
            <label className="field-label" htmlFor="agent-memory">
              What should {agent.name} remember for this work?
            </label>
            <textarea
              id="agent-memory"
              className="input"
              rows={3}
              value={memoryDraft}
              onChange={(event) => setMemoryDraft(event.target.value)}
              placeholder='Example: My project is called "Sunny". I prefer short answers.'
            />
            <div className="memory-actions">
              <button
                type="button"
                className="btn btn-red btn-small"
                onClick={() => {
                  onUpdateMemory(agent.id, memoryDraft.trim());
                  setMemoryOpen(false);
                  onNotify(`Memory saved for ${agent.name}.`);
                }}
              >
                Save memory
              </button>
            </div>
          </div>
        )}

        <div className="agent-chat">
          <Conversation
            key={agent.id}
            messages={agent.messages}
            busy={props.busy}
            onSend={props.onSend}
            onStop={props.onStop}
            placeholder={`Give ${agent.name} a task or ask a question…`}
            settings={props.settings}
            apiKey={props.apiKey}
            voiceOn={props.voiceOn}
            onToggleVoice={props.onToggleVoice}
            onNotify={props.onNotify}
            emptyArt={
              <div className="agent-hero" style={{ background: agent.color }} aria-hidden="true">
                {agent.emoji}
              </div>
            }
            emptyTitle={`${agent.name} is ready to set sail.`}
            emptyText={`${agent.role}. Tell ${agent.name} what you need. Ask for a task and ${agent.name} turns it into a plan you can run with the Set Sail button.`}
            emptySuggestions={AGENT_SUGGESTIONS}
            onShowAnnotations={props.onShowAnnotations}
            onSpeak={props.onSpeak}
            assistantName={agent.name}
            assistantEmoji={agent.emoji}
            assistantColor={agent.color}
          />
        </div>
      </section>
    </div>
  );
}
