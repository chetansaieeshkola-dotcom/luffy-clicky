import type { Annotation } from '../types';

export interface ScreenShot {
  dataUrl: string;
  width: number;
  height: number;
}

export interface OverlayPayload {
  annotations: Annotation[];
}

export interface DesktopBridge {
  isDesktop: true;
  getAppInfo(): Promise<{ isDesktop: boolean; hotkey: string; version: string; platform: string }>;
  captureScreen(): Promise<ScreenShot>;
  showOverlay(payload: OverlayPayload): Promise<boolean>;
  hideOverlay(): Promise<boolean>;
  getOverlayData(): Promise<OverlayPayload>;
  closeOverlay(): Promise<boolean>;
  onOverlayClosed(cb: () => void): () => void;
  onHotkey(cb: () => void): () => void;
  openExternal(url: string): Promise<boolean>;
  copyText(text: string): Promise<boolean>;
  getApiKey(): Promise<string>;
  setApiKey(key: string): Promise<boolean>;
  transcribe(payload: {
    baseUrl: string;
    apiKey: string;
    model: string;
    audioBase64: string;
    mime: string;
  }): Promise<string>;
}

declare global {
  interface Window {
    luffy?: DesktopBridge;
  }
}

export const bridge: DesktopBridge | undefined = typeof window !== 'undefined' ? window.luffy : undefined;
export const isDesktop = !!bridge;

const KEY_STORAGE = 'luffy-clicky:key';

export async function captureScreen(): Promise<ScreenShot> {
  if (bridge) return bridge.captureScreen();

  if (!navigator.mediaDevices?.getDisplayMedia) {
    throw new Error('Screen capture is not available here. Open the desktop app to let Luffy see your screen.');
  }

  let stream: MediaStream;
  try {
    stream = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: 5 }, audio: false });
  } catch {
    throw new Error('Screen capture was blocked or cancelled. In the desktop app, Luffy sees your screen right away.');
  }

  try {
    const video = document.createElement('video');
    video.srcObject = stream;
    video.muted = true;
    await video.play();
    await new Promise((resolve) => setTimeout(resolve, 300));
    const sourceWidth = video.videoWidth || 1280;
    const sourceHeight = video.videoHeight || 720;
    const scale = Math.min(1, 1280 / sourceWidth);
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(sourceWidth * scale));
    canvas.height = Math.max(1, Math.round(sourceHeight * scale));
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Could not read the screen capture.');
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    return { dataUrl: canvas.toDataURL('image/jpeg', 0.82), width: canvas.width, height: canvas.height };
  } finally {
    stream.getTracks().forEach((track) => track.stop());
  }
}

export async function openExternal(url: string): Promise<void> {
  if (bridge) {
    await bridge.openExternal(url);
    return;
  }
  window.open(url, '_blank', 'noopener,noreferrer');
}

export async function copyText(text: string): Promise<void> {
  if (bridge) {
    await bridge.copyText(text);
    return;
  }
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    // Clipboard can be blocked in an embedded preview; nothing else to do.
  }
}

export async function loadApiKey(): Promise<string> {
  if (bridge) {
    try {
      return await bridge.getApiKey();
    } catch {
      return '';
    }
  }
  try {
    return localStorage.getItem(KEY_STORAGE) || '';
  } catch {
    return '';
  }
}

export async function saveApiKey(key: string): Promise<void> {
  if (bridge) {
    await bridge.setApiKey(key);
    return;
  }
  try {
    if (key.trim()) localStorage.setItem(KEY_STORAGE, key.trim());
    else localStorage.removeItem(KEY_STORAGE);
  } catch {
    // Storage can be full or blocked; the key still works for this session.
  }
}
