import type {
  DesignCategory,
  FeaturedProject,
  GraphicDesignPiece,
  JournalEntry,
  JournalTopic,
} from '../data/portfolioData';

export interface ContactFormInput {
  name: string;
  email: string;
  topic: string;
  message: string;
}

export interface ContactFormErrors {
  name?: string;
  email?: string;
  topic?: string;
  message?: string;
}

export interface ContactValidationResult {
  isValid: boolean;
  errors: ContactFormErrors;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function getProjectBySlug(
  projects: FeaturedProject[],
  slug: string | null
): FeaturedProject | null {
  if (!slug) {
    return null;
  }
  return projects.find((project) => project.slug === slug) ?? null;
}

export function getAdjacentProjectSlugs(
  projects: FeaturedProject[],
  currentSlug: string | null
): { prevSlug: string | null; nextSlug: string | null } {
  if (!currentSlug || projects.length === 0) {
    return { prevSlug: null, nextSlug: null };
  }
  const index = projects.findIndex((p) => p.slug === currentSlug);
  if (index === -1) {
    return { prevSlug: null, nextSlug: null };
  }
  const prevIndex = (index - 1 + projects.length) % projects.length;
  const nextIndex = (index + 1) % projects.length;
  return {
    prevSlug: projects[prevIndex].slug,
    nextSlug: projects[nextIndex].slug,
  };
}

export function wrapCarouselIndex(index: number, total: number): number {
  if (total <= 0) {
    return 0;
  }
  return ((index % total) + total) % total;
}

export function stepCarouselVirtualIndex(
  virtualIndex: number,
  delta: number,
  total: number,
  cloneCount: number
): { nextVirtualIndex: number; normalizedRealIndex: number } {
  if (total <= 0) {
    return { nextVirtualIndex: 0, normalizedRealIndex: 0 };
  }
  const nextVirtualIndex = virtualIndex + delta;
  const normalizedRealIndex = wrapCarouselIndex(
    nextVirtualIndex - cloneCount,
    total
  );
  return { nextVirtualIndex, normalizedRealIndex };
}

export function getRecenteredVirtualIndex(
  virtualIndex: number,
  total: number,
  cloneCount: number
): number | null {
  if (total <= 0) {
    return null;
  }
  if (virtualIndex < cloneCount) {
    return virtualIndex + total;
  }
  if (virtualIndex >= cloneCount + total) {
    return virtualIndex - total;
  }
  return null;
}

export function hasUniqueDesignAssets(pieces: GraphicDesignPiece[]): boolean {
  const uniqueUrls = new Set(pieces.map((piece) => piece.imageUrl));
  return uniqueUrls.size === pieces.length;
}

export function filterDesignPieces(
  pieces: GraphicDesignPiece[],
  category: DesignCategory
): GraphicDesignPiece[] {
  if (category === 'all') {
    return pieces;
  }
  return pieces.filter((piece) => piece.category === category);
}

export function countDesignPieces(
  pieces: GraphicDesignPiece[]
): Record<DesignCategory, number> {
  const counts: Record<DesignCategory, number> = {
    all: pieces.length,
    flyers: 0,
    identity: 0,
    editorial: 0,
  };

  for (const piece of pieces) {
    counts[piece.category] += 1;
  }

  return counts;
}

export function filterJournalEntries(
  entries: JournalEntry[],
  topic: JournalTopic
): JournalEntry[] {
  if (topic === 'all') {
    return entries;
  }
  return entries.filter((entry) => entry.topic === topic);
}

export function getJournalEntryBySlug(
  entries: JournalEntry[],
  slug: string | null
): JournalEntry | null {
  if (!slug) {
    return null;
  }
  return entries.find((entry) => entry.slug === slug) ?? null;
}

export function validateContactForm(
  input: ContactFormInput
): ContactValidationResult {
  const errors: ContactFormErrors = {};
  const trimmedName = input.name.trim();
  const trimmedEmail = input.email.trim();
  const trimmedTopic = input.topic.trim();
  const trimmedMessage = input.message.trim();

  if (trimmedName.length < 2) {
    errors.name = 'Please enter your name (at least 2 characters).';
  }

  if (!trimmedEmail) {
    errors.email = 'Please provide a valid email address.';
  } else if (!EMAIL_PATTERN.test(trimmedEmail)) {
    errors.email = 'Enter a valid email format (e.g. name@domain.com).';
  }

  if (!trimmedTopic) {
    errors.topic = 'Please select an inquiry topic.';
  }

  if (trimmedMessage.length < 12) {
    errors.message = 'Please include a brief note (at least 12 characters).';
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
  };
}
