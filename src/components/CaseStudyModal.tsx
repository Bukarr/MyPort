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
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B111A]/85 p-4 backdrop-blur-sm md:p-8"
          onClick={onClose}
        >
          <motion.div
            key={project.slug}
            initial={{ opacity: 0, y: 14, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.985 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className="relative max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-[2px] border border-[#283547] bg-[#111B28] text-[#F2F0E9]"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="sticky top-0 z-10 flex items-center justify-between gap-4 border-b border-[#283547] bg-[#111B28]/95 px-6 py-4 backdrop-blur-sm">
              <div className="flex flex-wrap items-center gap-2 font-mono text-xs text-[#8593A3]">
                <span className="tabular-nums text-[#8DA9C4]">
                  {project.index}.
                </span>
                <span aria-hidden="true">·</span>
                <span>{project.categoryLabel}</span>
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label="Close project brief"
                className="inline-flex h-10 w-10 items-center justify-center rounded-[2px] border border-[#283547] bg-[#182333] text-[#F2F0E9] transition-colors duration-150 hover:border-[#8DA9C4] cursor-pointer"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="aspect-[16/9] w-full border-b border-[#283547]">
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
                className="font-display text-2xl font-medium tracking-[-0.02em] text-[#F2F0E9] md:text-3xl"
              >
                {project.title}
              </h2>
              <p className="mt-2 font-mono text-xs text-[#8593A3]">
                Role: <span className="text-[#B5BFCA]">{project.role}</span>
              </p>

              <div className="mt-7 grid grid-cols-1 gap-8 border-t border-[#283547] pt-6 md:grid-cols-2">
                <div>
                  <h3 className="font-mono text-xs text-[#8DA9C4]">Overview</h3>
                  <p className="mt-2.5 text-sm leading-relaxed text-[#B5BFCA]">
                    {project.overview}
                  </p>
                </div>
                <div>
                  <h3 className="font-mono text-xs text-[#8DA9C4]">
                    Architecture
                  </h3>
                  <p className="mt-2.5 text-sm leading-relaxed text-[#B5BFCA]">
                    {project.architectureNote}
                  </p>
                </div>
              </div>

              <div className="mt-7 border-t border-[#283547] pt-6">
                <h3 className="font-mono text-xs text-[#8DA9C4]">
                  Key Highlights
                </h3>
                <ul className="mt-3 space-y-2.5">
                  {project.highlights.map((item) => (
                    <li
                      key={item}
                      className="flex items-start gap-3 text-sm text-[#B5BFCA]"
                    >
                      <span
                        aria-hidden="true"
                        className="mt-2 h-1 w-1 shrink-0 bg-[#8DA9C4]"
                      />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="mt-7 border-t border-[#283547] pt-6">
                <h3 className="font-mono text-xs text-[#8DA9C4]">
                  Technologies
                </h3>
                <p className="mt-2 font-mono text-xs leading-relaxed text-[#F2F0E9]">
                  {project.technologies.join(' · ')}
                </p>
              </div>

              {(project.liveUrl || project.repoUrl) && (
                <div className="mt-7 flex flex-wrap items-center gap-3 border-t border-[#283547] pt-6">
                  {project.liveUrl && (
                    <a
                      href={project.liveUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-[40px] items-center gap-2 rounded-[2px] bg-[#F2F0E9] px-4 py-2 text-xs font-medium text-[#0B111A] transition-colors duration-150 hover:bg-[#8DA9C4]"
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
                      className="inline-flex min-h-[40px] items-center gap-2 rounded-[2px] border border-[#283547] bg-[#0B111A] px-4 py-2 text-xs font-medium text-[#F2F0E9] transition-colors duration-150 hover:border-[#8DA9C4]"
                    >
                      <Github className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>View GitHub Repository</span>
                    </a>
                  )}
                </div>
              )}

              {/* Sequential Case-Study Stepping */}
              {prevProject && nextProject && (
                <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-[#283547] pt-6">
                  <button
                    type="button"
                    onClick={() => onSelectProject(prevProject.slug)}
                    className="inline-flex min-h-[40px] items-center gap-2 rounded-[2px] border border-[#283547] bg-[#0B111A] px-3.5 py-2 font-mono text-xs text-[#B5BFCA] transition-colors duration-150 hover:border-[#8DA9C4] hover:text-[#F2F0E9] cursor-pointer"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Previous: {prevProject.title}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onSelectProject(nextProject.slug)}
                    className="inline-flex min-h-[40px] items-center gap-2 rounded-[2px] border border-[#283547] bg-[#0B111A] px-3.5 py-2 font-mono text-xs text-[#B5BFCA] transition-colors duration-150 hover:border-[#8DA9C4] hover:text-[#F2F0E9] cursor-pointer"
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
