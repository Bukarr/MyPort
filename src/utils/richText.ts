export type InlineToken =
  | { type: 'text'; value: string }
  | { type: 'bold'; value: string }
  | { type: 'italic'; value: string }
  | { type: 'code'; value: string }
  | { type: 'link'; label: string; href: string };

export type RichArticleBlock =
  | { type: 'h2'; tokens: InlineToken[] }
  | { type: 'h3'; tokens: InlineToken[] }
  | { type: 'blockquote'; tokens: InlineToken[] }
  | { type: 'ul'; items: InlineToken[][] }
  | { type: 'paragraph'; tokens: InlineToken[] };

export function isSafeArticleLinkUrl(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

/**
 * Parses safe inline markdown tokens without emitting HTML.
 * Supports: `code`, **bold**, *italic*, and [label](https://...).
 */
export function parseInlineMarkdown(input: string): InlineToken[] {
  const tokens: InlineToken[] = [];
  const pattern =
    /(`([^`]+)`)|(\*\*([^*]+)\*\*)|(\*([^*\n]+)\*)|(\[([^\]]+)\]\(([^)\s]+)\))/g;

  let lastIndex = 0;
  let match: RegExpExecArray | null = pattern.exec(input);

  while (match !== null) {
    if (match.index > lastIndex) {
      tokens.push({
        type: 'text',
        value: input.slice(lastIndex, match.index),
      });
    }

    if (match[1] !== undefined && match[2] !== undefined) {
      tokens.push({ type: 'code', value: match[2] });
    } else if (match[3] !== undefined && match[4] !== undefined) {
      tokens.push({ type: 'bold', value: match[4] });
    } else if (match[5] !== undefined && match[6] !== undefined) {
      tokens.push({ type: 'italic', value: match[6] });
    } else if (
      match[7] !== undefined &&
      match[8] !== undefined &&
      match[9] !== undefined
    ) {
      const label = match[8];
      const href = match[9].trim();
      if (isSafeArticleLinkUrl(href)) {
        tokens.push({ type: 'link', label, href });
      } else {
        tokens.push({ type: 'text', value: label });
      }
    }

    lastIndex = pattern.lastIndex;
    match = pattern.exec(input);
  }

  if (lastIndex < input.length) {
    tokens.push({
      type: 'text',
      value: input.slice(lastIndex),
    });
  }

  return tokens.length > 0 ? tokens : [{ type: 'text', value: input }];
}

/**
 * Converts an array of journal paragraphs/blocks into a typed AST for safe React rendering.
 * Supports headings (##, ###), blockquotes (>), bullet lists (- / *), and paragraphs.
 */
export function parseRichArticleBlocks(
  paragraphs: string[]
): RichArticleBlock[] {
  const blocks: RichArticleBlock[] = [];

  for (const rawBlock of paragraphs) {
    const cleaned = rawBlock.replace(/\r\n?/g, '\n').trim();
    if (!cleaned) continue;

    const lines = cleaned.split('\n').map((l) => l.trimEnd());
    let i = 0;

    while (i < lines.length) {
      const trimmed = lines[i].trim();
      if (!trimmed) {
        i += 1;
        continue;
      }

      if (trimmed.startsWith('### ')) {
        blocks.push({
          type: 'h3',
          tokens: parseInlineMarkdown(trimmed.slice(4).trim()),
        });
        i += 1;
        continue;
      }

      if (trimmed.startsWith('## ')) {
        blocks.push({
          type: 'h2',
          tokens: parseInlineMarkdown(trimmed.slice(3).trim()),
        });
        i += 1;
        continue;
      }

      if (trimmed.startsWith('# ')) {
        blocks.push({
          type: 'h2',
          tokens: parseInlineMarkdown(trimmed.slice(2).trim()),
        });
        i += 1;
        continue;
      }

      if (trimmed.startsWith('> ')) {
        const quoteLines: string[] = [];
        while (i < lines.length && lines[i].trim().startsWith('> ')) {
          quoteLines.push(lines[i].trim().slice(2).trim());
          i += 1;
        }
        blocks.push({
          type: 'blockquote',
          tokens: parseInlineMarkdown(quoteLines.join(' ')),
        });
        continue;
      }

      if (/^[-*]\s+/.test(trimmed)) {
        const listItems: InlineToken[][] = [];
        while (i < lines.length && /^[-*]\s+/.test(lines[i].trim())) {
          const itemText = lines[i].trim().replace(/^[-*]\s+/, '').trim();
          if (itemText) {
            listItems.push(parseInlineMarkdown(itemText));
          }
          i += 1;
        }
        if (listItems.length > 0) {
          blocks.push({ type: 'ul', items: listItems });
        }
        continue;
      }

      const paragraphLines: string[] = [];
      while (i < lines.length) {
        const candidate = lines[i].trim();
        if (
          !candidate ||
          candidate.startsWith('# ') ||
          candidate.startsWith('## ') ||
          candidate.startsWith('### ') ||
          candidate.startsWith('> ') ||
          /^[-*]\s+/.test(candidate)
        ) {
          break;
        }
        paragraphLines.push(candidate);
        i += 1;
      }

      if (paragraphLines.length > 0) {
        blocks.push({
          type: 'paragraph',
          tokens: parseInlineMarkdown(paragraphLines.join(' ')),
        });
      }
    }
  }

  return blocks;
}
