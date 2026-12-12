import { ArrowUpRight, ExternalLink, Github, Layers } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useState } from 'react';
import {
  SELECTED_PROJECTS,
  type FeaturedProject,
} from '../data/portfolioData';
import { EditorialMediaFrame } from './EditorialMediaFrame';

interface SelectedProjectsSectionProps {
  onSelectProject: (slug: string) => void;
}

type PreviewMode = 'cover' | 'blueprint';

export function SelectedProjectsSection({
  onSelectProject,
}: SelectedProjectsSectionProps) {
  const [previewModes, setPreviewModes] = useState<Record<string, PreviewMode>>(
    {}
  );

  const getMode = (slug: string): PreviewMode =>
    previewModes[slug] ?? 'cover';

  const setMode = (slug: string, mode: PreviewMode) => {
    setPreviewModes((prev) => ({ ...prev, [slug]: mode }));
  };

  return (
    <section
      id="projects"
      aria-labelledby="projects-heading"
      className="border-b border-hairline bg-surface py-20 md:py-24 transition-colors duration-200"
    >
      <div className="mx-auto max-w-[1200px] px-6 md:px-10">
        <div
          data-reveal
          className="flex flex-col justify-between gap-6 border-b border-hairline pb-8 md:flex-row md:items-end"
        >
          <div>
            <p className="font-mono text-xs tracking-wide text-accent">
              Selected Projects
            </p>
            <h2
              id="projects-heading"
              className="mt-3 font-display text-[clamp(1.75rem,3vw,2.5rem)] font-semibold leading-[1.14] tracking-[-0.025em] text-ink"
            >
              Three focused builds solving real community needs.
            </h2>
          </div>

          <p className="max-w-[42ch] text-sm font-normal leading-[1.68] text-ink-secondary">
            Engineered with offline resilience, low-bandwidth legibility, and
            practical human utility at the center.
          </p>
        </div>

        <div
          data-reveal-group
          className="mt-10 space-y-8"
          data-testid="selected-projects-list"
        >
          {SELECTED_PROJECTS.map((project: FeaturedProject) => {
            const activeMode = getMode(project.slug);

            return (
              <article
                key={project.slug}
                data-reveal-item
                className="group grid grid-cols-1 overflow-hidden rounded-xl border border-hairline bg-canvas transition-colors duration-200 hover:border-accent/70 lg:grid-cols-12"
              >
                {/* Interactive Preview Stage */}
                <div className="flex flex-col border-b border-hairline lg:col-span-5 lg:border-r lg:border-b-0">
                  <button
                    type="button"
                    onClick={() => onSelectProject(project.slug)}
                    aria-label={`Inspect ${project.title} case brief`}
                    className="relative block flex-1 w-full cursor-pointer text-left overflow-hidden"
                  >
                    <div className="aspect-[4/3] h-full w-full">
                      <AnimatePresence mode="wait" initial={false}>
                        <motion.div
                          key={`${project.slug}-${activeMode}`}
                          initial={{ opacity: 0.25 }}
                          animate={{ opacity: 1 }}
                          exit={{ opacity: 0.25 }}
                          transition={{ duration: 0.2 }}
                          className="h-full w-full"
                        >
                          <EditorialMediaFrame
                            imageUrl={project.imageUrl}
                            imageAlt={project.imageAlt}
                            diagramVariant={project.diagramVariant}
                            forceDiagram={activeMode === 'blueprint'}
                            title={project.title}
                            className="h-full w-full"
                          />
                        </motion.div>
                      </AnimatePresence>
                    </div>
                  </button>

                  {/* Interactive Preview Mode Switcher */}
                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-hairline bg-surface px-3 py-2.5 sm:px-4">
                    <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-ink-muted">
                      <Layers className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                      <span>Preview</span>
                    </span>

                    <div
                      role="tablist"
                      aria-label={`${project.title} preview mode`}
                      className="flex flex-wrap items-center gap-1 sm:gap-1.5"
                    >
                      <button
                        type="button"
                        role="tab"
                        aria-selected={activeMode === 'cover'}
                        onClick={() => setMode(project.slug, 'cover')}
                        className={`min-h-[32px] rounded-md border px-2 py-1 font-mono text-[11px] whitespace-nowrap transition-colors duration-150 sm:px-2.5 cursor-pointer ${
                          activeMode === 'cover'
                            ? 'border-accent bg-elevated text-ink'
                            : 'border-transparent text-ink-muted hover:text-ink'
                        }`}
                      >
                        Visual Cover
                      </button>
                      <button
                        type="button"
                        role="tab"
                        aria-selected={activeMode === 'blueprint'}
                        onClick={() => setMode(project.slug, 'blueprint')}
                        className={`min-h-[32px] rounded-md border px-2 py-1 font-mono text-[11px] whitespace-nowrap transition-colors duration-150 sm:px-2.5 cursor-pointer ${
                          activeMode === 'blueprint'
                            ? 'border-accent bg-elevated text-ink'
                            : 'border-transparent text-ink-muted hover:text-ink'
                        }`}
                      >
                        System Blueprint
                      </button>
                    </div>
                  </div>
                </div>

                {/* Editorial Specs & Links */}
                <div className="flex flex-col justify-between p-7 md:p-8 lg:col-span-7">
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-hairline pb-4 font-mono text-xs">
                      <div className="flex items-center gap-2 text-ink-muted">
                        <span className="tabular-nums text-accent">
                          {project.index}.
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{project.categoryLabel}</span>
                      </div>
                      <span className="text-ink-secondary">{project.role}</span>
                    </div>

                    <h3 className="mt-5 font-display text-2xl font-semibold tracking-[-0.02em] text-ink transition-colors duration-150 group-hover:text-accent md:text-[28px]">
                      {project.title}
                    </h3>

                    <p className="mt-2 text-sm font-medium leading-relaxed text-accent">
                      {project.tagline}
                    </p>

                    <p className="mt-4 text-sm font-normal leading-[1.7] text-ink-secondary">
                      {project.overview}
                    </p>

                    {/* Technologies as clean unboxed mono specification line */}
                    <div className="mt-6 border-t border-hairline/80 pt-4">
                      <p className="font-mono text-[11px] text-ink-muted">
                        Technologies
                      </p>
                      <p className="mt-1.5 font-mono text-xs leading-relaxed text-ink">
                        {project.technologies.join(' · ')}
                      </p>
                    </div>
                  </div>

                  {/* Actions & Verified Links */}
                  <div className="mt-7 flex flex-wrap items-center gap-3 border-t border-hairline pt-5">
                    <button
                      type="button"
                      onClick={() => onSelectProject(project.slug)}
                      className="group/btn inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-ink px-4 py-2 text-xs font-medium text-canvas whitespace-nowrap shrink-0 transition-all duration-150 hover:bg-accent hover:text-accent-ink active:scale-[0.98] cursor-pointer"
                    >
                      <span>Case Brief</span>
                      <ArrowUpRight
                        className="h-3.5 w-3.5 transition-transform duration-150 group-hover/btn:translate-x-0.5 group-hover/btn:-translate-y-0.5"
                        aria-hidden="true"
                      />
                    </button>

                    {project.liveUrl && (
                      <a
                        href={project.liveUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-hairline bg-surface px-4 py-2 text-xs font-medium text-ink whitespace-nowrap shrink-0 transition-colors duration-150 hover:border-accent hover:text-accent"
                      >
                        <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Live App</span>
                      </a>
                    )}

                    {project.repoUrl && (
                      <a
                        href={project.repoUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-hairline bg-surface px-4 py-2 text-xs font-medium text-ink-secondary whitespace-nowrap shrink-0 transition-colors duration-150 hover:border-accent hover:text-ink"
                      >
                        <Github className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Source Code</span>
                      </a>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
