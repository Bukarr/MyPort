import {
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Github,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect } from 'react';
import {
  SELECTED_PROJECTS,
  type FeaturedProject,
} from '../data/portfolioData';
import { getAdjacentProjectSlugs, getProjectBySlug } from '../utils/portfolio';
import { EditorialMediaFrame } from './EditorialMediaFrame';

interface CaseStudyModalProps {
  project: FeaturedProject | null;
  onSelectProject: (slug: string) => void;
  onClose: () => void;
}

export function CaseStudyModal({
  project,
  onSelectProject,
  onClose,
}: CaseStudyModalProps) {
  const { prevSlug, nextSlug } = getAdjacentProjectSlugs(
    SELECTED_PROJECTS,
    project?.slug ?? null
  );
  const prevProject = getProjectBySlug(SELECTED_PROJECTS, prevSlug);
  const nextProject = getProjectBySlug(SELECTED_PROJECTS, nextSlug);

  useEffect(() => {
    if (!project) {
      return;
    }

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [project, onClose]);

  return (
    <AnimatePresence>
      {project && (
        <motion.div
          key="case-study-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="case-study-title"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B111A]/80 p-4 backdrop-blur-sm md:p-8"
          onClick={onClose}
        >
          <motion.div
            key={project.slug}
            initial={{ opacity: 0, y: 14, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.985 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className="relative max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-xl border border-hairline bg-surface text-ink"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="sticky top-0 z-10 flex items-center justify-between gap-4 border-b border-hairline bg-surface/95 px-6 py-4 backdrop-blur-sm">
              <div className="flex flex-wrap items-center gap-2 font-mono text-xs text-ink-muted">
                <span className="tabular-nums text-accent">
                  {project.index}.
                </span>
                <span aria-hidden="true">·</span>
                <span>{project.categoryLabel}</span>
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label="Close project brief"
                className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-hairline bg-elevated text-ink transition-colors duration-150 hover:border-accent cursor-pointer"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="aspect-[16/9] w-full border-b border-hairline">
              <EditorialMediaFrame
                imageUrl={project.imageUrl}
                imageAlt={project.imageAlt}
                diagramVariant={project.diagramVariant}
                title={project.title}
                className="h-full w-full"
              />
            </div>

            <div className="p-6 md:p-8">
              <h2
                id="case-study-title"
                className="font-display text-2xl font-semibold tracking-[-0.022em] text-ink md:text-3xl"
              >
                {project.title}
              </h2>
              <p className="mt-2 font-mono text-xs text-ink-muted">
                Role: <span className="text-ink-secondary">{project.role}</span>
              </p>

              <div className="mt-7 grid grid-cols-1 gap-8 border-t border-hairline pt-6 md:grid-cols-2">
                <div>
                  <h3 className="font-mono text-xs text-accent">Overview</h3>
                  <p className="mt-2.5 text-sm font-normal leading-[1.7] text-ink-secondary">
                    {project.overview}
                  </p>
                </div>
                <div>
                  <h3 className="font-mono text-xs text-accent">
                    Architecture
                  </h3>
                  <p className="mt-2.5 text-sm font-normal leading-[1.7] text-ink-secondary">
                    {project.architectureNote}
                  </p>
                </div>
              </div>

              <div className="mt-7 border-t border-hairline pt-6">
                <h3 className="font-mono text-xs text-accent">
                  Key Highlights
                </h3>
                <ul className="mt-3 space-y-2.5">
                  {project.highlights.map((item) => (
                    <li
                      key={item}
                      className="flex items-start gap-3 text-sm text-ink-secondary"
                    >
                      <span
                        aria-hidden="true"
                        className="mt-2 h-1 w-1 shrink-0 bg-accent"
                      />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="mt-7 border-t border-hairline pt-6">
                <h3 className="font-mono text-xs text-accent">
                  Technologies
                </h3>
                <p className="mt-2 font-mono text-xs leading-relaxed text-ink">
                  {project.technologies.join(' · ')}
                </p>
              </div>

              {(project.liveUrl || project.repoUrl) && (
                <div className="mt-7 flex flex-wrap items-center gap-3 border-t border-hairline pt-6">
                  {project.liveUrl && (
                    <a
                      href={project.liveUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-ink px-4 py-2 text-xs font-medium text-canvas transition-colors duration-150 hover:bg-accent hover:text-accent-ink"
                    >
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Open Live Application</span>
                    </a>
                  )}
                  {project.repoUrl && (
                    <a
                      href={project.repoUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-hairline bg-canvas px-4 py-2 text-xs font-medium text-ink transition-colors duration-150 hover:border-accent"
                    >
                      <Github className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>View GitHub Repository</span>
                    </a>
                  )}
                </div>
              )}

              {/* Sequential Case-Study Stepping */}
              {prevProject && nextProject && (
                <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-hairline pt-6">
                  <button
                    type="button"
                    onClick={() => onSelectProject(prevProject.slug)}
                    className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-hairline bg-canvas px-3.5 py-2 font-mono text-xs text-ink-secondary transition-colors duration-150 hover:border-accent hover:text-ink cursor-pointer"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Previous: {prevProject.title}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onSelectProject(nextProject.slug)}
                    className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-hairline bg-canvas px-3.5 py-2 font-mono text-xs text-ink-secondary transition-colors duration-150 hover:border-accent hover:text-ink cursor-pointer"
                  >
                    <span>Next: {nextProject.title}</span>
                    <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
