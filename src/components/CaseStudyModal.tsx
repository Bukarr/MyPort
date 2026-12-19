import {
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  ExternalLink,
  Github,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useState } from 'react';
import type { TechProjectItem } from '../data/portfolioData';
import { copyTextToClipboard } from '../utils/clipboard';
import {
  buildProjectShareUrl,
  getPrimaryProjectImage,
} from '../utils/cmsValidation';
import { getAdjacentProjectSlugs, getProjectBySlug } from '../utils/portfolio';
import { EditorialMediaFrame } from './EditorialMediaFrame';

interface CaseStudyModalProps {
  projects: TechProjectItem[];
  project: TechProjectItem | null;
  onSelectProject: (slug: string) => void;
  onClose: () => void;
}

export function CaseStudyModal({
  projects,
  project,
  onSelectProject,
  onClose,
}: CaseStudyModalProps) {
  const [activeImageId, setActiveImageId] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);

  useEffect(() => {
    setCopiedLink(false);
    if (!project) {
      setActiveImageId(null);
      return;
    }
    const primary = getPrimaryProjectImage(project.images);
    setActiveImageId(primary?.id ?? null);
  }, [project]);

  const handleCopyProjectLink = async () => {
    if (!project) return;
    const shareUrl = buildProjectShareUrl(project.slug);
    const ok = await copyTextToClipboard(shareUrl);
    if (ok) {
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2400);
    }
  };

  const { prevSlug, nextSlug } = getAdjacentProjectSlugs(
    projects,
    project?.slug ?? null
  );
  const prevProject = getProjectBySlug(projects, prevSlug);
  const nextProject = getProjectBySlug(projects, nextSlug);

  const activeImage =
    project?.images.find((img) => img.id === activeImageId) ??
    (project ? getPrimaryProjectImage(project.images) : null);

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

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  data-testid="project-modal-copy-link"
                  onClick={() => void handleCopyProjectLink()}
                  className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-hairline bg-elevated px-3 text-xs font-medium text-ink transition-colors duration-150 hover:border-accent hover:text-accent cursor-pointer"
                >
                  {copiedLink ? (
                    <>
                      <Check
                        className="h-3.5 w-3.5 text-accent"
                        aria-hidden="true"
                      />
                      <span>Link Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Copy Link</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close project brief"
                  className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-hairline bg-elevated text-ink transition-colors duration-150 hover:border-accent cursor-pointer"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="border-b border-hairline bg-canvas">
              <div className="aspect-[16/9] w-full">
                {activeImage ? (
                  <img
                    src={activeImage.imageUrl}
                    alt={activeImage.alt || project.title}
                    className="h-full w-full object-contain bg-canvas p-2"
                  />
                ) : (
                  <EditorialMediaFrame
                    diagramVariant={project.diagramVariant}
                    forceDiagram
                    title={project.title}
                    className="h-full w-full"
                  />
                )}
              </div>

              {activeImage?.caption && (
                <p className="border-t border-hairline/70 px-6 py-2.5 font-mono text-[11px] text-ink-muted">
                  {activeImage.caption}
                </p>
              )}

              {project.images.length > 1 && (
                <div
                  role="tablist"
                  aria-label="Project screenshots"
                  className="flex flex-wrap items-center gap-2.5 border-t border-hairline px-6 py-3 bg-surface/70"
                >
                  {project.images.map((img, idx) => {
                    const isSelected = activeImage?.id === img.id;
                    return (
                      <button
                        key={img.id}
                        type="button"
                        role="tab"
                        aria-selected={isSelected}
                        aria-label={`View screenshot ${idx + 1}${img.isPrimary ? ' (primary)' : ''}`}
                        onClick={() => setActiveImageId(img.id)}
                        className={`relative h-14 w-20 overflow-hidden rounded-lg border transition-all duration-150 cursor-pointer ${
                          isSelected
                            ? 'border-accent ring-1 ring-accent'
                            : 'border-hairline opacity-75 hover:opacity-100'
                        }`}
                      >
                        <img
                          src={img.imageUrl}
                          alt={img.alt}
                          className="h-full w-full object-cover"
                        />
                        {img.isPrimary && (
                          <span className="absolute right-1 bottom-1 rounded bg-[#0B111A]/85 px-1 py-0.5 font-mono text-[9px] text-[#F2F0E9]">
                            Main
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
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

              {project.highlights.length > 0 && (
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
              )}

              {project.technologies.length > 0 && (
                <div className="mt-7 border-t border-hairline pt-6">
                  <h3 className="font-mono text-xs text-accent">
                    Technologies
                  </h3>
                  <p className="mt-2 font-mono text-xs leading-relaxed text-ink">
                    {project.technologies.join(' · ')}
                  </p>
                </div>
              )}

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

              {projects.length > 1 && prevProject && nextProject && (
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
