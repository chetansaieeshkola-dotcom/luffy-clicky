import type { Chat, View } from '../types';
import { LuffyAvatar } from './LuffyAvatar';

interface SidebarProps {
  view: View;
  onSelectView: (view: View) => void;
  chats: Chat[];
  activeChatId: string;
  onSelectChat: (id: string) => void;
  onNewChat: () => void;
  onDeleteChat: (id: string) => void;
}

const NAV: Array<{ view: View; label: string; icon: string; hint: string }> = [
  { view: 'talk', label: 'Talk to Luffy', icon: '💬', hint: 'Ask, talk, draw' },
  { view: 'agents', label: 'Nakama agents', icon: '🏴‍☠️', hint: 'Crew that does tasks' },
  { view: 'log', label: "Ship's Log", icon: '📜', hint: 'Every past chat' },
  { view: 'settings', label: 'Settings', icon: '⚙️', hint: 'Key, voice, privacy' },
];

export function Sidebar({
  view,
  onSelectView,
  chats,
  activeChatId,
  onSelectChat,
  onNewChat,
  onDeleteChat,
}: SidebarProps) {
  const visibleChats = chats.filter((chat) => chat.messages.length > 0 || chat.id === activeChatId);

  return (
    <aside className="sidebar">
      <nav className="nav" aria-label="Main">
        {NAV.map((item) => (
          <button
            key={item.view}
            type="button"
            className={`nav-item ${view === item.view ? 'active' : ''}`}
            onClick={() => onSelectView(item.view)}
            aria-current={view === item.view ? 'page' : undefined}
          >
            <span className="nav-icon" aria-hidden="true">{item.icon}</span>
            <span className="nav-text">
              <span className="nav-label">{item.label}</span>
              <span className="nav-hint">{item.hint}</span>
            </span>
          </button>
        ))}
      </nav>

      <div className="chat-list-wrap">
        <div className="chat-list-head">
          <span className="sidebar-kicker">Log Pose voyages</span>
          <button type="button" className="new-chat-btn" onClick={onNewChat} title="Start a new chat">
            + New
          </button>
        </div>
        <div className="chat-list">
          {visibleChats.map((chat) => {
            const active = chat.id === activeChatId && view === 'talk';
            const count = chat.messages.length;
            return (
              <div key={chat.id} className={`chat-item ${active ? 'active' : ''}`}>
                <button
                  type="button"
                  className="chat-item-main"
                  onClick={() => onSelectChat(chat.id)}
                  title={chat.title}
                >
                  <span className="chat-item-icon" aria-hidden="true">🧭</span>
                  <span className="chat-item-title">{chat.title}</span>
                  {count > 0 && <span className="chat-item-count">{count}</span>}
                </button>
                {count > 0 && (
                  <button
                    type="button"
                    className="chat-item-delete"
                    onClick={() => onDeleteChat(chat.id)}
                    aria-label={`Delete chat ${chat.title}`}
                    title="Delete this chat"
                  >
                    ✕
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>

      <div className="poster-wrap">
        <div className="poster" aria-hidden="true">
          <div className="poster-top">WANTED</div>
          <div className="poster-face">
            <LuffyAvatar size={84} />
          </div>
          <div className="poster-name">MONKEY D. LUFFY</div>
          <div className="poster-sub">CAPTAIN · STRAW HAT PIRATES</div>
          <div className="poster-dead">DEAD OR ALIVE</div>
          <div className="poster-bounty">฿3,000,000,000</div>
        </div>
        <p className="sidebar-foot">Fan-made app. One Piece belongs to Eiichiro Oda.</p>
      </div>
    </aside>
  );
}
