import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type KeyboardEvent,
  type ReactNode,
} from 'react';
import type { Annotation, Message, MessageImage, Settings } from '../types';
import { parseAssistant } from '../lib/annotations';
import { captureScreen, copyText, isDesktop } from '../lib/desktop';
import {
  canDictate,
  startDictation,
  sttModelFor,
  type CloudDictation,
  type DictationController,
} from '../lib/speech';
import { Markdown } from './Markdown';
import { StepPlan } from './StepPlan';
import { LuffyAvatar } from './LuffyAvatar';

export interface QuickAsk {
  label: string;
  prompt: string;
  screen?: boolean;
}

interface ConversationProps {
  messages: Message[];
  busy: boolean;
  onSend: (text: string, image?: MessageImage) => void;
  onStop: () => void;
  placeholder: string;
  settings: Settings;
  apiKey: string;
  voiceOn: boolean;
  onToggleVoice: () => void;
  onNotify: (message: string) => void;
  pendingShot?: MessageImage | null;
  onPendingShotUsed?: () => void;
  voicePing?: number;
  emptyArt?: ReactNode;
  emptyTitle: string;
  emptyText: string;
  emptySuggestions?: QuickAsk[];
  onShowAnnotations: (annotations: Annotation[]) => void;
  onSpeak: (text: string) => void;
  assistantName: string;
  assistantEmoji?: string;
  assistantColor?: string;
}

interface BubbleProps {
  message: Message;
  busy: boolean;
  isLast: boolean;
  assistantName: string;
  assistantEmoji?: string;
  assistantColor?: string;
  onShowAnnotations: (annotations: Annotation[]) => void;
  onSpeak: (text: string) => void;
  onNotify: (message: string) => void;
}

function MessageBubble({
  message,
  busy,
  isLast,
  assistantName,
  assistantEmoji,
  assistantColor,
  onShowAnnotations,
  onSpeak,
  onNotify,
}: BubbleProps) {
  const parsed = useMemo(() => parseAssistant(message.text), [message.text]);

  if (message.role === 'user') {
    return (
      <div className="msg-row user">
        <div className="bubble user-bubble">
          {message.image?.dataUrl && (
            <div className="shot">
              <img src={message.image.dataUrl} alt="Screen shared with Luffy" />
              <span className="shot-label">📷 {message.image.label}</span>
            </div>
          )}
          <p className="user-text">{message.text}</p>
        </div>
        <div className="msg-avatar user-avatar" aria-hidden="true">
          You
        </div>
      </div>
    );
  }

  const annotations = message.annotations?.length ? message.annotations : parsed.annotations;
  const steps = message.steps?.length ? message.steps : parsed.steps;
  const waiting = busy && isLast && !parsed.clean;

  return (
    <div className={`msg-row assistant ${message.error ? 'error' : ''}`}>
      {assistantEmoji ? (
        <div className="msg-avatar assistant-avatar emoji-avatar" style={{ background: assistantColor || '#ffd23f' }} aria-hidden="true">
          {assistantEmoji}
        </div>
      ) : (
        <div className="msg-avatar assistant-avatar" aria-hidden="true">
          <LuffyAvatar size={38} />
        </div>
      )}
      <div className="bubble assistant-bubble">
        <div className="bubble-name">
          {assistantName}
          {message.error ? ' · trouble on deck' : ''}
        </div>

        {waiting ? (
          <div className="typing" aria-label={`${assistantName} is thinking`}>
            <span />
            <span />
            <span />
          </div>
        ) : (
          <>
            <Markdown text={parsed.clean} />
            {steps.length > 0 && <StepPlan steps={steps} onNotify={onNotify} />}
            {!message.error && parsed.clean && (
              <div className="bubble-actions">
                {annotations.length > 0 && (
                  <button type="button" className="mini-btn" onClick={() => onShowAnnotations(annotations)}>
                    ✏️ Draw on screen
                  </button>
                )}
                <button type="button" className="mini-btn" onClick={() => onSpeak(parsed.clean)}>
                  🔊 Read aloud
                </button>
                <button
                  type="button"
                  className="mini-btn"
                  onClick={() => {
                    void copyText(parsed.clean);
                    onNotify('Copied to the clipboard.');
                  }}
                >
                  📋 Copy
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

export function Conversation(props: ConversationProps) {
  const {
    messages,
    busy,
    onSend,
    onStop,
    placeholder,
    settings,
    apiKey,
    voiceOn,
    onToggleVoice,
    onNotify,
    pendingShot,
    onPendingShotUsed,
    voicePing,
    emptyArt,
    emptyTitle,
    emptyText,
    emptySuggestions,
    onShowAnnotations,
    onSpeak,
    assistantName,
    assistantEmoji,
    assistantColor,
  } = props;

  const [text, setText] = useState('');
  const [image, setImage] = useState<MessageImage | null>(null);
  const [listening, setListening] = useState(false);
  const [capturing, setCapturing] = useState(false);

  const listRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const dictRef = useRef<DictationController | null>(null);
  const baseTextRef = useRef('');

  const micAvailable = useMemo(() => canDictate(settings), [settings.provider]);
  const micHint = micAvailable
    ? listening
      ? 'Stop listening'
      : 'Talk to Luffy'
    : isDesktop
      ? 'Voice input needs OpenAI, Groq or a custom transcription model. Pick one in Settings, or type your message.'
      : 'Voice input is not available in this browser preview. It works in Chrome, or in the desktop app with OpenAI, Groq or custom.';

  const cloud = useMemo<CloudDictation | null>(() => {
    if (!isDesktop) return null;
    const model = sttModelFor(settings.provider);
    if (!model) return null;
    return { baseUrl: settings.baseUrl, apiKey, model };
  }, [settings.provider, settings.baseUrl, apiKey]);

  // Keep the newest message in view.
  useEffect(() => {
    const el = listRef.current;
    // Do not scroll the welcome screen: its top would hide under the header.
    if (el && messages.length > 0) el.scrollTop = el.scrollHeight;
  }, [messages, busy]);

  // A screenshot taken by the global hotkey arrives from the app shell.
  useEffect(() => {
    if (pendingShot) {
      setImage(pendingShot);
      onPendingShotUsed?.();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingShot]);

  const stopListening = useCallback(() => {
    const controller = dictRef.current;
    dictRef.current = null;
    controller?.stop();
    setListening(false);
  }, []);

  const toggleListening = useCallback(async () => {
    if (listening) {
      stopListening();
      return;
    }
    if (!micAvailable) {
      onNotify(micHint);
      return;
    }

    baseTextRef.current = text.trim() ? `${text.trim()} ` : '';
    setListening(true);
    try {
      const controller = await startDictation(
        {
          onPartial: (spoken) => setText(baseTextRef.current + spoken),
          onFinal: (spoken) => {
            setText((baseTextRef.current + spoken).trim());
            window.requestAnimationFrame(() => textareaRef.current?.focus());
          },
          onError: (message) => onNotify(message),
          onEnd: () => {
            dictRef.current = null;
            setListening(false);
          },
        },
        cloud,
      );
      dictRef.current = controller;
    } catch (err) {
      setListening(false);
      onNotify(err instanceof Error ? err.message : 'Voice input failed.');
    }
  }, [listening, micAvailable, micHint, text, cloud, onNotify, stopListening]);

  // Stop the microphone when leaving this chat.
  useEffect(() => {
    return () => {
      const controller = dictRef.current;
      dictRef.current = null;
      controller?.stop();
    };
  }, []);

  // The global hotkey asks this conversation to start listening.
  const toggleRef = useRef(toggleListening);
  toggleRef.current = toggleListening;
  const lastPingRef = useRef(voicePing ?? 0);
  useEffect(() => {
    const ping = voicePing ?? 0;
    if (ping > lastPingRef.current) {
      lastPingRef.current = ping;
      const timer = window.setTimeout(() => {
        void toggleRef.current();
      }, 450);
      return () => window.clearTimeout(timer);
    }
    return undefined;
  }, [voicePing]);

  const autoGrow = (el: HTMLTextAreaElement) => {
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 150)}px`;
  };

  const handleChange = (event: ChangeEvent<HTMLTextAreaElement>) => {
    setText(event.target.value);
    autoGrow(event.target);
  };

  const submit = () => {
    const value = text.trim();
    if ((!value && !image) || busy) return;
    if (listening) stopListening();
    onSend(value || 'Look at my screen and tell me what you see.', image ?? undefined);
    setText('');
    setImage(null);
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.focus();
    }
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      submit();
    }
  };

  const handleCapture = async () => {
    if (capturing) return;
    setCapturing(true);
    try {
      const shot = await captureScreen();
      setImage({
        dataUrl: shot.dataUrl,
        width: shot.width,
        height: shot.height,
        label: 'Your screen · not saved',
      });
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Screen capture failed.');
    } finally {
      setCapturing(false);
    }
  };

  const quickAsk = async (suggestion: QuickAsk) => {
    if (busy) return;
    let shot: MessageImage | undefined;
    if (suggestion.screen) {
      try {
        const cap = await captureScreen();
        shot = {
          dataUrl: cap.dataUrl,
          width: cap.width,
          height: cap.height,
          label: 'Your screen · not saved',
        };
      } catch (err) {
        onNotify(err instanceof Error ? err.message : 'Screen capture failed.');
        return;
      }
    }
    onSend(suggestion.prompt, shot);
  };

  return (
    <div className="conversation">
      <div className="messages" ref={listRef}>
        {messages.length === 0 ? (
          <div className="empty">
            <div className="empty-art">{emptyArt}</div>
            <h2 className="empty-title">{emptyTitle}</h2>
            <p className="empty-text">{emptyText}</p>
            {emptySuggestions && emptySuggestions.length > 0 && (
              <div className="suggestions">
                {emptySuggestions.map((suggestion) => (
                  <button
                    key={suggestion.label}
                    type="button"
                    className="suggestion"
                    onClick={() => void quickAsk(suggestion)}
                    disabled={busy || capturing}
                  >
                    <span aria-hidden="true">{suggestion.screen ? '📷' : '⚡'}</span> {suggestion.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        ) : (
          <div className="message-list">
            {messages.map((message, index) => (
              <MessageBubble
                key={message.id}
                message={message}
                busy={busy}
                isLast={index === messages.length - 1}
                assistantName={assistantName}
                assistantEmoji={assistantEmoji}
                assistantColor={assistantColor}
                onShowAnnotations={onShowAnnotations}
                onSpeak={onSpeak}
                onNotify={onNotify}
              />
            ))}
          </div>
        )}
      </div>

      <div className="composer-wrap">
        <div className="composer">
          {image && (
            <div className="attach-chip">
              {image.dataUrl ? (
                <img src={image.dataUrl} alt="Screen ready to share" />
              ) : (
                <span className="attach-icon" aria-hidden="true">📷</span>
              )}
              <div className="attach-text">
                <strong>{image.label}</strong>
                <span>Screenshots stay in memory and are never saved to disk.</span>
              </div>
              <button type="button" className="attach-remove" onClick={() => setImage(null)} aria-label="Remove screenshot">
                ✕
              </button>
            </div>
          )}

          <textarea
            ref={textareaRef}
            className="composer-input"
            rows={1}
            value={text}
            placeholder={listening ? 'Listening… speak now, nakama!' : placeholder}
            onChange={handleChange}
            onKeyDown={handleKeyDown}
            aria-label={`Message ${assistantName}`}
          />

          <div className="composer-row">
            <div className="composer-tools">
              <button
                type="button"
                className={`tool-btn ${image ? 'active' : ''}`}
                onClick={() => {
                  if (image) setImage(null);
                  else void handleCapture();
                }}
                disabled={busy || capturing}
                title="Let Luffy see your screen for this message"
              >
                {capturing ? '📷 Capturing…' : image ? '📷 Screen attached' : '📷 See screen'}
              </button>
              <button
                type="button"
                className={`tool-btn mic-btn ${listening ? 'listening' : ''}`}
                onClick={() => void toggleListening()}
                title={micHint}
                aria-pressed={listening}
              >
                {listening ? '⏹ Listening…' : '🎙️ Talk'}
              </button>
              <button
                type="button"
                className={`tool-btn ${voiceOn ? 'active' : ''}`}
                onClick={onToggleVoice}
                title="Read answers out loud"
                aria-pressed={voiceOn}
              >
                {voiceOn ? '🔊 Voice on' : '🔇 Voice off'}
              </button>
            </div>

            {busy ? (
              <button type="button" className="send-btn stop" onClick={onStop}>
                ■ Stop
              </button>
            ) : (
              <button type="button" className="send-btn" onClick={submit} disabled={!text.trim() && !image}>
                Send <span aria-hidden="true">⚡</span>
              </button>
            )}
          </div>
        </div>
        <p className="privacy-note">
          Luffy sees your screen only when you press <strong>See screen</strong> or the hotkey. Screenshots are never saved.
        </p>
      </div>
    </div>
  );
}
