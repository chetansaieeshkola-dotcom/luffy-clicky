export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function inline(raw: string): string {
  const links: string[] = [];
  const codes: string[] = [];
  let s = raw;

  s = s.replace(/`([^`\n]+)`/g, (_m, code: string) => {
    codes.push(`<code class="md-inline">${code}</code>`);
    return `\u0002${codes.length - 1}\u0002`;
  });

  s = s.replace(/\[([^\]\n]+)\]\((https?:\/\/[^\s)]+)\)/g, (_m, label: string, url: string) => {
    links.push(`<a href="${url}" target="_blank" rel="noreferrer noopener">${label}</a>`);
    return `\u0001${links.length - 1}\u0001`;
  });

  s = s.replace(/(https?:\/\/[^\s<)\u0001]+)/g, (_m, url: string) => {
    const trimmed = url.replace(/[.,;:!?]+$/, '');
    const tail = url.slice(trimmed.length);
    links.push(`<a href="${trimmed}" target="_blank" rel="noreferrer noopener">${trimmed}</a>`);
    return `\u0001${links.length - 1}\u0001${tail}`;
  });

  s = s.replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>');
  s = s.replace(/(^|[\s(])\*([^*\n]+)\*/g, '$1<em>$2</em>');

  s = s.replace(/\u0002(\d+)\u0002/g, (_m, i: string) => codes[Number(i)] ?? '');
  s = s.replace(/\u0001(\d+)\u0001/g, (_m, i: string) => links[Number(i)] ?? '');
  return s;
}

/** Small, safe Markdown renderer: escapes HTML first, then adds a few tags. */
export function renderMarkdown(source: string): string {
  const codeBlocks: string[] = [];
  const withPlaceholders = (source || '').replace(/```[^\n]*\n?([\s\S]*?)```/g, (_m, code: string) => {
    codeBlocks.push(`<pre class="md-code"><code>${escapeHtml(String(code).replace(/\n$/, ''))}</code></pre>`);
    return `\n@@CODEBLOCK${codeBlocks.length - 1}@@\n`;
  });

  const lines = escapeHtml(withPlaceholders).split(/\r?\n/);
  const out: string[] = [];
  let paragraph: string[] = [];
  let listType: 'ul' | 'ol' | null = null;

  const flushParagraph = () => {
    if (paragraph.length) {
      out.push(`<p>${paragraph.map(inline).join('<br/>')}</p>`);
      paragraph = [];
    }
  };
  const closeList = () => {
    if (listType) {
      out.push(`</${listType}>`);
      listType = null;
    }
  };
  const openList = (type: 'ul' | 'ol') => {
    if (listType !== type) {
      closeList();
      out.push(`<${type}>`);
      listType = type;
    }
  };

  for (const line of lines) {
    const trimmed = line.trim();

    const codeMatch = /^@@CODEBLOCK(\d+)@@$/.exec(trimmed);
    if (codeMatch) {
      flushParagraph();
      closeList();
      out.push(codeBlocks[Number(codeMatch[1])] ?? '');
      continue;
    }

    if (!trimmed) {
      flushParagraph();
      closeList();
      continue;
    }

    const heading = /^(#{1,4})\s+(.*)$/.exec(trimmed);
    if (heading) {
      flushParagraph();
      closeList();
      out.push(`<h4 class="md-h">${inline(heading[2])}</h4>`);
      continue;
    }

    const bullet = /^[-*•]\s+(.*)$/.exec(trimmed);
    if (bullet) {
      flushParagraph();
      openList('ul');
      out.push(`<li>${inline(bullet[1])}</li>`);
      continue;
    }

    const numbered = /^\d+[.)]\s+(.*)$/.exec(trimmed);
    if (numbered) {
      flushParagraph();
      openList('ol');
      out.push(`<li>${inline(numbered[1])}</li>`);
      continue;
    }

    if (/^&gt;\s?/.test(trimmed)) {
      flushParagraph();
      closeList();
      out.push(`<blockquote>${inline(trimmed.replace(/^&gt;\s?/, ''))}</blockquote>`);
      continue;
    }

    if (/^(---+|\*\*\*+)$/.test(trimmed)) {
      flushParagraph();
      closeList();
      out.push('<hr/>');
      continue;
    }

    closeList();
    paragraph.push(trimmed);
  }

  flushParagraph();
  closeList();
  return out.join('\n');
}
