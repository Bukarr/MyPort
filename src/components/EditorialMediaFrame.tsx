import { useEffect, useRef, useState } from 'react';

export type DiagramVariant =
  | 'systems-blueprint'
  | 'typography-grid'
  | 'curriculum-architecture';

interface EditorialMediaFrameProps {
  imageUrl?: string;
  imageAlt?: string;
  diagramVariant?: DiagramVariant;
  forceDiagram?: boolean;
  priority?: boolean;
  objectPosition?: 'center' | 'top';
  width?: number;
  height?: number;
  title: string;
  className?: string;
}

function ArchitecturalDiagram({
  variant,
  title,
}: {
  variant: DiagramVariant;
  title: string;
}) {
  return (
    <div
      className="relative flex h-full w-full items-center justify-center overflow-hidden bg-surface p-6 transition-colors duration-200"
      aria-label={`${title} architectural schematic`}
    >
      <svg
        viewBox="0 0 400 300"
        className="h-full w-full max-w-[360px] text-accent"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        role="img"
        aria-hidden="true"
      >
        <defs>
          <pattern
            id={`grid-${variant}`}
            width="24"
            height="24"
            patternUnits="userSpaceOnUse"
          >
            <path
              d="M 24 0 L 0 0 0 24"
              stroke="var(--theme-hairline)"
              strokeWidth="0.75"
              strokeOpacity="0.65"
            />
          </pattern>
        </defs>
        <rect width="400" height="300" fill={`url(#grid-${variant})`} />

        {variant === 'systems-blueprint' && (
          <g>
            <rect
              x="44"
              y="56"
              width="124"
              height="74"
              stroke="var(--theme-accent)"
              strokeWidth="1.2"
              fill="var(--theme-elevated)"
            />
            <rect
              x="232"
              y="56"
              width="124"
              height="74"
              stroke="var(--theme-hairline)"
              strokeWidth="1.2"
              fill="var(--theme-canvas)"
            />
            <rect
              x="138"
              y="174"
              width="124"
              height="74"
              stroke="var(--theme-accent)"
              strokeWidth="1.2"
              fill="var(--theme-elevated)"
            />
            <path
              d="M168 93 H232 M106 130 V211 H138 M294 130 V211 H262"
              stroke="var(--theme-accent)"
              strokeWidth="1.1"
              strokeDasharray="4 4"
            />
            <circle cx="168" cy="93" r="3" fill="var(--theme-ink)" />
            <circle cx="232" cy="93" r="3" fill="var(--theme-accent)" />
            <line x1="60" y1="80" x2="132" y2="80" stroke="var(--theme-ink)" strokeWidth="1.5" />
            <line x1="60" y1="96" x2="112" y2="96" stroke="var(--theme-ink-muted)" strokeWidth="1" />
            <line x1="248" y1="80" x2="320" y2="80" stroke="var(--theme-ink-secondary)" strokeWidth="1.5" />
            <line x1="154" y1="198" x2="226" y2="198" stroke="var(--theme-ink)" strokeWidth="1.5" />
            <line x1="154" y1="214" x2="208" y2="214" stroke="var(--theme-ink-muted)" strokeWidth="1" />
          </g>
        )}

        {variant === 'typography-grid' && (
          <g>
            <rect
              x="48"
              y="42"
              width="304"
              height="216"
              stroke="var(--theme-hairline)"
              strokeWidth="1.2"
              fill="var(--theme-canvas)"
            />
            <line x1="148" y1="42" x2="148" y2="258" stroke="var(--theme-hairline)" strokeWidth="1" />
            <line x1="252" y1="42" x2="252" y2="258" stroke="var(--theme-hairline)" strokeWidth="1" />
            <line x1="48" y1="118" x2="352" y2="118" stroke="var(--theme-accent)" strokeWidth="1.1" />
            <rect x="64" y="60" width="68" height="40" fill="var(--theme-elevated)" stroke="var(--theme-accent)" strokeWidth="1" />
            <line x1="164" y1="68" x2="332" y2="68" stroke="var(--theme-ink)" strokeWidth="2.5" />
            <line x1="164" y1="84" x2="296" y2="84" stroke="var(--theme-ink)" strokeWidth="2.5" />
            <line x1="164" y1="100" x2="238" y2="100" stroke="var(--theme-ink-muted)" strokeWidth="1.2" />
            <rect x="64" y="138" width="68" height="96" fill="var(--theme-elevated)" stroke="var(--theme-hairline)" strokeWidth="1" />
            <rect x="164" y="138" width="72" height="96" fill="var(--theme-elevated)" stroke="var(--theme-hairline)" strokeWidth="1" />
            <rect x="268" y="138" width="68" height="96" fill="var(--theme-elevated)" stroke="var(--theme-accent)" strokeWidth="1" />
          </g>
        )}

        {variant === 'curriculum-architecture' && (
          <g>
            <circle cx="98" cy="150" r="34" stroke="var(--theme-accent)" strokeWidth="1.3" fill="var(--theme-elevated)" />
            <circle cx="200" cy="96" r="28" stroke="var(--theme-hairline)" strokeWidth="1.3" fill="var(--theme-canvas)" />
            <circle cx="200" cy="204" r="28" stroke="var(--theme-hairline)" strokeWidth="1.3" fill="var(--theme-canvas)" />
            <rect
              x="276"
              y="116"
              width="76"
              height="68"
              stroke="var(--theme-ink)"
              strokeWidth="1.2"
              fill="var(--theme-elevated)"
            />
            <path
              d="M128 134 L174 108 M128 166 L174 192 M226 108 L276 138 M226 192 L276 162"
              stroke="var(--theme-accent)"
              strokeWidth="1.1"
            />
            <circle cx="98" cy="150" r="5" fill="var(--theme-ink)" />
            <line x1="292" y1="142" x2="336" y2="142" stroke="var(--theme-ink)" strokeWidth="1.5" />
            <line x1="292" y1="156" x2="324" y2="156" stroke="var(--theme-ink-muted)" strokeWidth="1" />
          </g>
        )}
      </svg>
    </div>
  );
}

export function EditorialMediaFrame({
  imageUrl,
  imageAlt,
  diagramVariant = 'systems-blueprint',
  forceDiagram = false,
  priority = false,
  objectPosition = 'center',
  width = 1200,
  height = 900,
  title,
  className = '',
}: EditorialMediaFrameProps) {
  const isDataUrl = Boolean(imageUrl && imageUrl.trim().startsWith('data:'));
  const imgRef = useRef<HTMLImageElement | null>(null);
  const [hasError, setHasError] = useState(false);
  const [isLoaded, setIsLoaded] = useState(() => Boolean(priority || isDataUrl));

  useEffect(() => {
    setHasError(false);
    const el = imgRef.current;
    if (priority || isDataUrl || (el && el.complete && el.naturalWidth > 0)) {
      setIsLoaded(true);
    } else {
      setIsLoaded(false);
    }
  }, [imageUrl, isDataUrl, priority]);

  if (forceDiagram || !imageUrl || hasError) {
    return (
      <div className={`relative overflow-hidden bg-surface ${className}`}>
        <ArchitecturalDiagram variant={diagramVariant} title={title} />
      </div>
    );
  }

  return (
    <div className={`relative overflow-hidden bg-surface ${className}`}>
      <img
        ref={imgRef}
        src={imageUrl}
        alt={imageAlt || title}
        width={width}
        height={height}
        loading={priority ? 'eager' : 'lazy'}
        decoding={priority || isDataUrl ? 'sync' : 'async'}
        fetchPriority={priority ? 'high' : 'auto'}
        referrerPolicy="no-referrer"
        onLoad={() => setIsLoaded(true)}
        onError={() => setHasError(true)}
        className={`h-full w-full object-cover ${
          objectPosition === 'top' ? 'object-top' : 'object-center'
        } transition-all duration-300 ease-out group-hover:scale-[1.025] ${
          isLoaded ? 'opacity-100' : 'opacity-0'
        }`}
      />
      <div
        className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0B111A]/55 via-transparent to-[#0B111A]/10"
        aria-hidden="true"
      />
    </div>
  );
}
