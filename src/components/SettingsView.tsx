import { useEffect, useState } from 'react';
import type { ProviderId, Settings } from '../types';
import { PROVIDERS, testConnection } from '../lib/ai';
import { openExternal } from '../lib/desktop';

interface SettingsViewProps {
  settings: Settings;
  apiKey: string;
  appInfo: { isDesktop: boolean; hotkey: string; version: string; platform: string };
  onSave: (settings: Settings, apiKey: string) => void | Promise<void>;
  onClearAll: () => void | Promise<void>;
  onNotify: (message: string) => void;
}

export function SettingsView({ settings, apiKey, appInfo, onSave, onClearAll, onNotify }: SettingsViewProps) {
  const [form, setForm] = useState<Settings>(settings);
  const [draftKey, setDraftKey] = useState(apiKey);
  const [showKey, setShowKey] = useState(false);
  const [testing, setTesting] = useState(false);
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    setForm(settings);
    setDraftKey(apiKey);
    setStatus(null);
  }, [settings, apiKey]);

  const provider = PROVIDERS[form.provider];
  const needsKey = form.provider !== 'custom';

  const changeProvider = (next: ProviderId) => {
    const info = PROVIDERS[next];
    setForm((current) => ({
      ...current,
      provider: next,
      baseUrl: info.baseUrl,
      model: info.models[0],
    }));
    setStatus(null);
  };

  const save = () => {
    const next: Settings = {
      ...form,
      baseUrl: form.baseUrl.trim() || PROVIDERS[form.provider].baseUrl,
      model: form.model.trim() || PROVIDERS[form.provider].models[0],
      userName: form.userName.trim(),
      memory: form.memory.trim(),
      voiceRate: Math.max(0.6, Math.min(1.6, Number(form.voiceRate) || 1)),
    };
    setForm(next);
    void onSave(next, draftKey.trim());
    setStatus({ ok: true, text: 'Saved! Your key, voice and memory are set for the next voyage.' });
  };

  const test = async () => {
    const key = draftKey.trim();
    if (needsKey && !key) {
      setStatus({ ok: false, text: 'Paste an API key first, then test the connection. (No key means demo mode.)' });
      return;
    }
    setTesting(true);
    setStatus(null);
    try {
      const reply = await testConnection({
        provider: form.provider,
        baseUrl: form.baseUrl.trim() || provider.baseUrl,
        apiKey: key,
        model: form.model.trim() || provider.models[0],
      });
      setStatus({ ok: true, text: `Connected! The reply was: "${reply || 'Ahoy!'}"` });
    } catch (err) {
      setStatus({ ok: false, text: err instanceof Error ? err.message : 'The connection test failed.' });
    } finally {
      setTesting(false);
    }
  };

  return (
    <div className="settings-view">
      <div className="settings-head">
        <div>
          <span className="kicker">Tune your ship</span>
          <h2 className="view-title">Settings</h2>
        </div>
        <div className="settings-actions">
          <button type="button" className="btn btn-outline" onClick={() => void test()} disabled={testing}>
            {testing ? 'Testing…' : '🔌 Test connection'}
          </button>
          <button type="button" className="btn btn-red" onClick={save}>
            💾 Save settings
          </button>
        </div>
      </div>

      {status && (
        <div className={`settings-status ${status.ok ? 'ok' : 'bad'}`} role="status">
          {status.ok ? '✅' : '⚠️'} {status.text}
        </div>
      )}

      <div className="settings-grid">
        <section className="card">
          <h3 className="card-title">🧠 AI provider</h3>
          <p className="card-sub">
            Luffy-clicky talks straight to the provider you choose. Without a key you get <strong>demo mode</strong> with
            sample replies.
          </p>

          <label className="field">
            <span className="field-label">Provider</span>
            <select
              className="input"
              value={form.provider}
              onChange={(event) => changeProvider(event.target.value as ProviderId)}
            >
              {(Object.keys(PROVIDERS) as ProviderId[]).map((id) => (
                <option key={id} value={id}>
                  {PROVIDERS[id].label}
                </option>
              ))}
            </select>
            <span className="field-help">{provider.tagline}</span>
          </label>

          <label className="field">
            <span className="field-label">Model</span>
            <input
              className="input"
              list="model-suggestions"
              value={form.model}
              onChange={(event) => setForm({ ...form, model: event.target.value })}
              placeholder={provider.models[0]}
              spellCheck={false}
              autoComplete="off"
            />
            <datalist id="model-suggestions">
              {provider.models.map((model) => (
                <option key={model} value={model} />
              ))}
            </datalist>
            <span className="field-help">Pick a vision model so Luffy can see your screenshots. You can type any model name.</span>
          </label>

          <label className="field">
            <span className="field-label">API base URL</span>
            <input
              className="input"
              value={form.baseUrl}
              onChange={(event) => setForm({ ...form, baseUrl: event.target.value })}
              spellCheck={false}
              autoComplete="off"
            />
            <span className="field-help">
              {form.provider === 'custom'
                ? 'Any OpenAI-compatible server. For Ollama, allow this app in OLLAMA_ORIGINS.'
                : 'OpenAI-compatible endpoint. Change it only if you use a proxy.'}
            </span>
          </label>

          <label className="field">
            <span className="field-label">API key</span>
            <div className="key-row">
              <input
                className="input"
                type={showKey ? 'text' : 'password'}
                value={draftKey}
                onChange={(event) => setDraftKey(event.target.value)}
                placeholder={needsKey ? 'Paste your key here' : 'Not needed for a local server (optional)'}
                spellCheck={false}
                autoComplete="off"
              />
              <button type="button" className="btn btn-outline btn-small" onClick={() => setShowKey((value) => !value)}>
                {showKey ? 'Hide' : 'Show'}
              </button>
            </div>
            <span className="field-help">
              {appInfo.isDesktop
                ? 'Saved on this device only, encrypted with your operating system keychain when available.'
                : 'Saved in this browser only. In the desktop app the key is encrypted with your OS keychain.'}
            </span>
            {provider.keyUrl && (
              <button type="button" className="link-btn" onClick={() => void openExternal(provider.keyUrl)}>
                Get a {provider.label} key ↗
              </button>
            )}
          </label>

          <p className="card-note">
            ℹ️ Voice input in the desktop app uses the provider&apos;s Whisper endpoint. OpenRouter has no voice input;
            choose OpenAI, Groq or a custom Whisper server for that. Typing always works.
          </p>
        </section>

        <div className="card-stack">
          <section className="card">
            <h3 className="card-title">🔊 Voice</h3>
            <label className="switch-row">
              <input
                type="checkbox"
                checked={form.voiceReply}
                onChange={(event) => setForm({ ...form, voiceReply: event.target.checked })}
              />
              <span className="switch" aria-hidden="true" />
              <span className="switch-text">
                <strong>Speak replies out loud</strong>
                <small>Luffy reads answers with your computer&apos;s built-in voice. You can mute any time from the chat bar.</small>
              </span>
            </label>
            <label className="field">
              <span className="field-label">
                Speaking speed <span className="field-value">{Number(form.voiceRate).toFixed(2)}×</span>
              </span>
              <input
                className="range"
                type="range"
                min={0.7}
                max={1.3}
                step={0.05}
                value={form.voiceRate}
                onChange={(event) => setForm({ ...form, voiceRate: Number(event.target.value) })}
              />
            </label>
          </section>

          <section className="card">
            <h3 className="card-title">🧠 What Luffy remembers</h3>
            <p className="card-sub">This is added to every chat and to every agent. Keep it short: preferences, projects, how you like answers.</p>
            <label className="field">
              <span className="field-label">Your name or crew name</span>
              <input
                className="input"
                value={form.userName}
                onChange={(event) => setForm({ ...form, userName: event.target.value })}
                placeholder="e.g. Captain Maya"
                maxLength={40}
              />
            </label>
            <label className="field">
              <span className="field-label">Notes for Luffy</span>
              <textarea
                className="input"
                rows={4}
                value={form.memory}
                onChange={(event) => setForm({ ...form, memory: event.target.value })}
                placeholder="e.g. I am learning Blender. Give me short answers with numbered steps. My project is called Sunny."
              />
            </label>
          </section>

          <section className="card">
            <h3 className="card-title">🖥️ Desktop</h3>
            <ul className="info-list">
              <li>
                <strong>Global hotkey:</strong> <kbd>{appInfo.hotkey}</kbd>{' '}
                {appInfo.isDesktop ? '— works anywhere. It opens Luffy, takes a screenshot and starts listening.' : '— works in the desktop app. This browser preview has no global hotkey.'}
              </li>
              <li>
                <strong>Desktop extras:</strong> tray icon, always-on-top drawing overlay on your whole screen, and an
                encrypted key store.
              </li>
              <li>
                <strong>This window:</strong> {appInfo.isDesktop ? `Luffy-clicky desktop v${appInfo.version} (${appInfo.platform})` : 'Browser preview of the Luffy-clicky interface.'}
              </li>
            </ul>
            <p className="card-note">
              Run the desktop app with <code>npm run desktop</code>. Build installers with <code>npm run dist</code>.
            </p>
          </section>

          <section className="card card-privacy">
            <h3 className="card-title">🔒 Privacy &amp; data</h3>
            <ul className="info-list">
              <li>Luffy looks at your screen only when you press <strong>See screen</strong> or the hotkey.</li>
              <li>Screenshots are sent to your AI provider for that one answer. They are never written to disk.</li>
              <li>Chats, agents and memory live on this device only.</li>
              <li>Nothing goes through a Luffy-clicky server: your key talks straight to the provider you chose.</li>
            </ul>
            <div className="danger-row">
              <button
                type="button"
                className="btn btn-ghost-danger"
                onClick={() => {
                  if (window.confirm('Erase all chats, agents, memory and the saved API key on this device?')) {
                    void onClearAll();
                    setStatus(null);
                    onNotify('All data erased.');
                  }
                }}
              >
                🗑️ Erase all my data
              </button>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
