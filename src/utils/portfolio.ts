import type {
  GraphicDesignPiece,
  JournalEntry,
  JournalTopic,
  TechProjectItem,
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

export interface VirtualCarouselSlide {
  piece: GraphicDesignPiece;
  realIndex: number;
  isClone: boolean;
  key: string;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function getProjectBySlug(
  projects: TechProjectItem[],
  slug: string | null
): TechProjectItem | null {
  if (!slug) {
    return null;
  }
  return projects.find((project) => project.slug === slug) ?? null;
}

export function getAdjacentProjectSlugs(
  projects: TechProjectItem[],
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
  if (cloneCount === 0) {
    const wrapped = wrapCarouselIndex(virtualIndex + delta, total);
    return { nextVirtualIndex: wrapped, normalizedRealIndex: wrapped };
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
  if (total <= 0 || cloneCount <= 0) {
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

export function buildCarouselSlides(
  items: GraphicDesignPiece[],
  cloneCount: number = 4
): {
  slides: VirtualCarouselSlide[];
  usesClones: boolean;
  activeCloneCount: number;
} {
  const total = items.length;
  if (total === 0) {
    return { slides: [], usesClones: false, activeCloneCount: 0 };
  }

  // Use seamless infinite-loop clone buffer once there are enough cards to fill the desktop track
  if (total < cloneCount) {
    return {
      slides: items.map((piece, idx) => ({
        piece,
        realIndex: idx,
        isClone: false,
        key: `real-${piece.id}`,
      })),
      usesClones: false,
      activeCloneCount: 0,
    };
  }

  const leading: VirtualCarouselSlide[] = items
    .slice(-cloneCount)
    .map((piece, idx) => ({
      piece,
      realIndex: total - cloneCount + idx,
      isClone: true,
      key: `clone-pre-${piece.id}-${idx}`,
    }));

  const canonical: VirtualCarouselSlide[] = items.map((piece, idx) => ({
    piece,
    realIndex: idx,
    isClone: false,
    key: `real-${piece.id}`,
  }));

  const trailing: VirtualCarouselSlide[] = items
    .slice(0, cloneCount)
    .map((piece, idx) => ({
      piece,
      realIndex: idx,
      isClone: true,
      key: `clone-post-${piece.id}-${idx}`,
    }));

  return {
    slides: [...leading, ...canonical, ...trailing],
    usesClones: true,
    activeCloneCount: cloneCount,
  };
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

export function buildWhatsAppMessageUrl(
  phoneNumber: string,
  input: ContactFormInput
): string {
  const digits = phoneNumber.replace(/\D/g, '');
  const lines = [
    'Hello BUKARR,',
    `Name: ${input.name.trim()}`,
    `Email: ${input.email.trim()}`,
    `Focus: ${input.topic.trim()}`,
    '',
    'Message:',
    input.message.trim(),
  ];
  return `https://wa.me/${digits}?text=${encodeURIComponent(lines.join('\n'))}`;
}
