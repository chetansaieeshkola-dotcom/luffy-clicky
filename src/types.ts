export type Annotation =
  | { type: 'point'; x: number; y: number; label?: string }
  | { type: 'circle'; x: number; y: number; r: number; label?: string }
  | { type: 'arrow'; x1: number; y1: number; x2: number; y2: number; label?: string }
  | { type: 'rect'; x: number; y: number; w: number; h: number; label?: string }
  | { type: 'text'; x: number; y: number; label: string }
  | { type: 'pen'; points: Array<[number, number]>; label?: string };

export interface StepAction {
  type: 'open' | 'copy';
  value: string;
}

export interface Step {
  title: string;
  detail: string;
  action?: StepAction;
}

export interface MessageImage {
  dataUrl: string;
  label: string;
  width?: number;
  height?: number;
}

export interface Message {
  id: string;
  role: 'user' | 'assistant';
  /** Assistant text keeps the raw model output (with tags). Use parseAssistant() to display it. */
  text: string;
  time: number;
  image?: MessageImage;
  annotations?: Annotation[];
  steps?: Step[];
  error?: boolean;
}

export interface Chat {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
  messages: Message[];
}

export type ProviderId = 'openrouter' | 'openai' | 'groq' | 'custom';

export interface Settings {
  provider: ProviderId;
  baseUrl: string;
  model: string;
  voiceReply: boolean;
  voiceRate: number;
  memory: string;
  userName: string;
}

export interface AgentConfig {
  id: string;
  name: string;
  role: string;
  emoji: string;
  color: string;
  prompt: string;
}

export interface Agent extends AgentConfig {
  createdAt: number;
  memory: string;
  messages: Message[];
}

export type View = 'talk' | 'agents' | 'log' | 'settings';

export type SendTarget = { kind: 'talk'; id: string } | { kind: 'agent'; id: string };
