import {
  parseRichArticleBlocks,
  type InlineToken,
} from '../utils/richText';

interface RichArticleBodyProps {
  paragraphs: string[];
  keyPrefix?: string;
  compact?: boolean;
}

function renderInlineTokens(tokens: InlineToken[], keyPrefix: string) {
  return tokens.map((token, idx) => {
    const key = `${keyPrefix}-t-${idx}`;
    switch (token.type) {
      case 'bold':
        return (
          <strong key={key} className="font-semibold text-ink">
            {token.value}
          </strong>
        );
      case 'italic':
        return (
          <em key={key} className="italic text-ink-secondary">
            {token.value}
          </em>
        );
      case 'code':
        return (
          <code
            key={key}
            className="rounded border border-hairline bg-canvas px-1.5 py-0.5 font-mono text-[0.86em] text-accent"
          >
            {token.value}
          </code>
        );
      case 'link':
        return (
          <a
            key={key}
            href={token.href}
            target="_blank"
            rel="noopener noreferrer"
            className="text-accent underline underline-offset-4 transition-colors hover:text-ink"
          >
            {token.label}
          </a>
        );
      default:
        return <span key={key}>{token.value}</span>;
    }
  });
}

export function RichArticleBody({
  paragraphs,
  keyPrefix = 'article',
  compact = false,
}: RichArticleBodyProps) {
  const blocks = parseRichArticleBlocks(paragraphs);

  return (
    <div
      className={
        compact
          ? 'space-y-3 text-sm font-normal leading-[1.7] text-ink-secondary'
          : 'space-y-5 text-[15.5px] font-normal leading-[1.82] text-ink-secondary md:text-[16px]'
      }
    >
      {blocks.map((block, idx) => {
        const blockKey = `${keyPrefix}-b-${idx}`;
        switch (block.type) {
          case 'h2':
            return (
              <h2
                key={blockKey}
                className={
                  compact
                    ? 'pt-2 font-display text-base font-semibold tracking-[-0.015em] text-ink'
                    : 'pt-3 font-display text-xl font-semibold tracking-[-0.02em] text-ink md:text-[1.35rem]'
                }
              >
                {renderInlineTokens(block.tokens, blockKey)}
              </h2>
            );
          case 'h3':
            return (
              <h3
                key={blockKey}
                className={
                  compact
                    ? 'pt-1 font-display text-sm font-semibold text-ink'
                    : 'pt-2 font-display text-lg font-semibold tracking-[-0.015em] text-ink'
                }
              >
                {renderInlineTokens(block.tokens, blockKey)}
              </h3>
            );
          case 'blockquote':
            return (
              <blockquote
                key={blockKey}
                className="border-l-2 border-accent pl-4 italic text-ink"
              >
                {renderInlineTokens(block.tokens, blockKey)}
              </blockquote>
            );
          case 'ul':
            return (
              <ul key={blockKey} className="space-y-2 pl-1">
                {block.items.map((itemTokens, itemIdx) => (
                  <li
                    key={`${blockKey}-li-${itemIdx}`}
                    className="flex items-start gap-3"
                  >
                    <span
                      aria-hidden="true"
                      className="mt-2.5 h-1.5 w-1.5 shrink-0 bg-accent"
                    />
                    <span>
                      {renderInlineTokens(
                        itemTokens,
                        `${blockKey}-li-${itemIdx}`
                      )}
                    </span>
                  </li>
                ))}
              </ul>
            );
          default:
            return (
              <p key={blockKey}>
                {renderInlineTokens(block.tokens, blockKey)}
              </p>
            );
        }
      })}
    </div>
  );
}
