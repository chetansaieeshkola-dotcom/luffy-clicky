import type { Annotation, Step } from '../types';

const TAG_RE = /\[\[\s*(point|circle|arrow|rect|text|pen|step)\s*:([^\]]*)\]\]/g;
const PARTIAL_RE = /\[\[\s*(?:point|circle|arrow|rect|text|pen|step)\s*:[^\]]*$/;

function toNum(value: string | undefined): number | null {
  if (value === undefined) return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

function clamp(value: number, min = 0, max = 1000): number {
  return Math.max(min, Math.min(max, value));
}

/**
 * Pulls Luffy's drawing tags and task-step tags out of raw model text.
 * The returned `clean` text is what the user should see.
 */
export function parseAssistant(raw: string): { clean: string; annotations: Annotation[]; steps: Step[] } {
  const annotations: Annotation[] = [];
  const steps: Step[] = [];
  const source = raw || '';

  const withoutTags = source.replace(TAG_RE, (_match, kind: string, body: string) => {
    const text = body.trim();
    const pipe = text.indexOf('|');
    const argsPart = (pipe >= 0 ? text.slice(0, pipe) : text).trim();
    const label = pipe >= 0 ? text.slice(pipe + 1).trim() : '';
    const args = argsPart.split(',').map((s) => s.trim());

    if (kind === 'step') {
      const title = argsPart;
      if (!title) return '';
      const parts = label.split('|').map((s) => s.trim());
      const detail = parts[0] || '';
      const rawAction = parts[1] || '';
      const actionMatch = /^(open|copy)\s+([\s\S]+)$/i.exec(rawAction);
      const step: Step = { title, detail };
      if (actionMatch) {
        step.action = { type: actionMatch[1].toLowerCase() as 'open' | 'copy', value: actionMatch[2].trim() };
      }
      steps.push(step);
      return '';
    }

    if (kind === 'point') {
      const x = toNum(args[0]);
      const y = toNum(args[1]);
      if (x === null || y === null) return '';
      annotations.push({ type: 'point', x: clamp(x), y: clamp(y), label: label || undefined });
      return '';
    }

    if (kind === 'circle') {
      const x = toNum(args[0]);
      const y = toNum(args[1]);
      const r = toNum(args[2]);
      if (x === null || y === null) return '';
      annotations.push({
        type: 'circle',
        x: clamp(x),
        y: clamp(y),
        r: Math.max(12, Math.min(400, r === null ? 60 : r)),
        label: label || undefined,
      });
      return '';
    }

    if (kind === 'arrow') {
      const x1 = toNum(args[0]);
      const y1 = toNum(args[1]);
      const x2 = toNum(args[2]);
      const y2 = toNum(args[3]);
      if (x1 === null || y1 === null || x2 === null || y2 === null) return '';
      annotations.push({
        type: 'arrow',
        x1: clamp(x1),
        y1: clamp(y1),
        x2: clamp(x2),
        y2: clamp(y2),
        label: label || undefined,
      });
      return '';
    }

    if (kind === 'rect') {
      const x = toNum(args[0]);
      const y = toNum(args[1]);
      const w = toNum(args[2]);
      const h = toNum(args[3]);
      if (x === null || y === null || w === null || h === null) return '';
      annotations.push({ type: 'rect', x: clamp(x), y: clamp(y), w: Math.max(1, w), h: Math.max(1, h), label: label || undefined });
      return '';
    }

    if (kind === 'text') {
      const x = toNum(args[0]);
      const y = toNum(args[1]);
      if (x === null || y === null || !label) return '';
      annotations.push({ type: 'text', x: clamp(x), y: clamp(y), label });
      return '';
    }

    if (kind === 'pen') {
      const pairs = argsPart.split(/\s+/).filter(Boolean);
      const points: Array<[number, number]> = [];
      for (const pair of pairs) {
        const [px, py] = pair.split(',').map((s) => toNum(s.trim()));
        if (px !== undefined && py !== undefined && px !== null && py !== null) {
          points.push([clamp(px), clamp(py)]);
        }
      }
      if (points.length < 2) return '';
      annotations.push({ type: 'pen', points, label: label || undefined });
      return '';
    }

    return '';
  });

  // While the reply is still streaming, hide a half-written tag at the very end.
  const clean = withoutTags.replace(PARTIAL_RE, '').replace(/[ \t]+\n/g, '\n').trimEnd();
  return { clean, annotations, steps };
}

/** Plain text with every tag removed. Used for speech and history. */
export function plainText(raw: string): string {
  return parseAssistant(raw).clean;
}
