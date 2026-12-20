import {
  PROFILE,
  type EditableProfileContent,
  type JournalEntry,
} from '../data/portfolioData';

export const DEFAULT_SITE_TITLE =
  'Abubakar Sadiq Tajudeen (BUKARR) — Developer & Tech Educator';

export const DEFAULT_SITE_DESCRIPTION =
  'Official portfolio of Abubakar Sadiq Tajudeen (BUKARR) — Full-Stack Developer, Graphic Designer & Technology Educator in Zaria, Kaduna State, Nigeria.';

export const DEFAULT_OG_IMAGE_PATH = '/assets/brand/og-cover.jpg';

export const PUBLIC_ROBOTS_DIRECTIVE =
  'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1';

export const PRIVATE_ROBOTS_DIRECTIVE = 'noindex, nofollow';

export function buildAbsoluteUrl(origin: string, pathnameOrPath: string): string {
  const cleanOrigin = origin.replace(/\/+$/, '');
  const cleanPath = pathnameOrPath.startsWith('/')
    ? pathnameOrPath
    : `/${pathnameOrPath}`;
  return `${cleanOrigin}${cleanPath}`;
}

export function buildRobotsDirective(pathname: string): string {
  if (pathname === '/admin' || pathname.startsWith('/admin/')) {
    return PRIVATE_ROBOTS_DIRECTIVE;
  }
  return PUBLIC_ROBOTS_DIRECTIVE;
}

export function buildPersonJsonLd(
  origin: string,
  profile: EditableProfileContent
): Record<string, unknown> {
  const rootUrl = buildAbsoluteUrl(origin, '/');
  const imageUrl = buildAbsoluteUrl(origin, DEFAULT_OG_IMAGE_PATH);
  const sameAs = profile.directChannels
    .map((ch) => ch.href.trim())
    .filter((href) => /^https?:\/\//i.test(href) && !href.includes('wa.me/'));
  const knowsAbout = Array.from(
    new Set([
      'Full-Stack Web Development',
      ...profile.techStack,
      'Graphic Design',
      'Event Flyers and Editorial Posters',
      'STEM Education',
      'Technology Literacy Advocacy',
      ...profile.growingInterests.map((item) => item.title),
    ])
  );

  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebSite',
        '@id': `${rootUrl}#website`,
        url: rootUrl,
        name: `${PROFILE.moniker} — ${PROFILE.name}`,
        alternateName: [
          PROFILE.moniker,
          'Bukarr',
          `${PROFILE.name} Portfolio`,
        ],
        description: DEFAULT_SITE_DESCRIPTION,
        inLanguage: 'en-NG',
        publisher: { '@id': `${rootUrl}#person` },
      },
      {
        '@type': 'ProfilePage',
        '@id': `${rootUrl}#profilepage`,
        url: rootUrl,
        name: DEFAULT_SITE_TITLE,
        inLanguage: 'en-NG',
        mainEntity: { '@id': `${rootUrl}#person` },
      },
      {
        '@type': 'Person',
        '@id': `${rootUrl}#person`,
        name: PROFILE.name,
        givenName: 'Abubakar Sadiq',
        familyName: 'Tajudeen',
        alternateName: [PROFILE.moniker, 'Bukarr'],
        url: rootUrl,
        image: imageUrl,
        description: profile.heroDescription || DEFAULT_SITE_DESCRIPTION,
        jobTitle: [
          'Full-Stack Developer',
          'Graphic Designer',
          'Tech Literacy Advocate',
          'Technology Educator',
          'STEM Educator',
        ],
        knowsAbout,
        email: `mailto:${profile.email || PROFILE.email}`,
        telephone: `+${(profile.whatsappNumber || PROFILE.whatsappNumber).replace(/[^\d]/g, '')}`,
        homeLocation: {
          '@type': 'Place',
          name: profile.location || PROFILE.location,
        },
        address: {
          '@type': 'PostalAddress',
          addressLocality: 'Zaria',
          addressRegion: 'Kaduna State',
          addressCountry: 'NG',
        },
        alumniOf: {
          '@type': 'EducationalOrganization',
          name: 'Federal University of Education (FUE), Zaria',
        },
        memberOf: [
          {
            '@type': 'Organization',
            name: 'NACOS (Federal University of Education, Zaria Chapter)',
          },
          {
            '@type': 'Organization',
            name: 'Logos Circle Zaria',
          },
        ],
        sameAs,
      },
    ],
  };
}

export function buildArticleJsonLd(
  entry: JournalEntry,
  origin: string
): Record<string, unknown> {
  const articleUrl = buildAbsoluteUrl(origin, `/journal/${entry.slug}`);
  const rootUrl = buildAbsoluteUrl(origin, '/');
  const imageUrl = buildAbsoluteUrl(origin, DEFAULT_OG_IMAGE_PATH);

  return {
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    headline: entry.title,
    description: entry.summary,
    articleSection: entry.topicLabel,
    url: articleUrl,
    mainEntityOfPage: articleUrl,
    image: imageUrl,
    datePublished: entry.createdAt,
    dateModified: entry.updatedAt || entry.createdAt,
    inLanguage: 'en-NG',
    author: {
      '@type': 'Person',
      name: PROFILE.name,
      alternateName: PROFILE.moniker,
      url: rootUrl,
    },
    publisher: {
      '@type': 'Person',
      name: PROFILE.name,
      alternateName: PROFILE.moniker,
      url: rootUrl,
    },
  };
}

function upsertMeta(
  attr: 'name' | 'property',
  key: string,
  content: string
): void {
  if (typeof document === 'undefined') return;
  let meta = document.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
  if (!meta) {
    meta = document.createElement('meta');
    meta.setAttribute(attr, key);
    document.head.appendChild(meta);
  }
  meta.setAttribute('content', content);
}

export function applyRouteSeoMeta(params: {
  pathname: string;
  title?: string;
  description?: string;
  ogType?: 'profile' | 'article' | 'website';
  profile?: EditableProfileContent;
}): void {
  if (typeof document === 'undefined' || typeof window === 'undefined') return;

  const {
    pathname,
    title = DEFAULT_SITE_TITLE,
    description = DEFAULT_SITE_DESCRIPTION,
    ogType = 'profile',
    profile,
  } = params;

  const origin = window.location.origin;
  const canonicalUrl = buildAbsoluteUrl(origin, pathname);
  const absoluteOgImage = buildAbsoluteUrl(origin, DEFAULT_OG_IMAGE_PATH);

  document.title = title;

  let canonicalLink = document.querySelector<HTMLLinkElement>(
    'link[rel="canonical"]'
  );
  if (!canonicalLink) {
    canonicalLink = document.createElement('link');
    canonicalLink.rel = 'canonical';
    document.head.appendChild(canonicalLink);
  }
  canonicalLink.href = canonicalUrl;

  upsertMeta('name', 'robots', buildRobotsDirective(pathname));
  upsertMeta('name', 'description', description);
  upsertMeta('property', 'og:type', ogType);
  upsertMeta('property', 'og:title', title);
  upsertMeta('property', 'og:description', description);
  upsertMeta('property', 'og:url', canonicalUrl);
  upsertMeta('property', 'og:image', absoluteOgImage);
  upsertMeta('name', 'twitter:title', title);
  upsertMeta('name', 'twitter:description', description);
  upsertMeta('name', 'twitter:image', absoluteOgImage);

  if (profile) {
    const scriptId = 'bukarr-structured-data';
    let scriptEl = document.getElementById(scriptId) as HTMLScriptElement | null;
    if (!scriptEl) {
      scriptEl = document.createElement('script');
      scriptEl.id = scriptId;
      scriptEl.type = 'application/ld+json';
      document.head.appendChild(scriptEl);
    }
    scriptEl.textContent = JSON.stringify(buildPersonJsonLd(origin, profile));
  }
}

export function upsertArticleJsonLd(
  entry: JournalEntry | null
): () => void {
  if (typeof document === 'undefined' || typeof window === 'undefined') {
    return () => {};
  }
  const scriptId = 'bukarr-article-jsonld';
  const existing = document.getElementById(scriptId);
  if (!entry) {
    existing?.remove();
    return () => {};
  }

  let scriptEl = existing as HTMLScriptElement | null;
  if (!scriptEl) {
    scriptEl = document.createElement('script');
    scriptEl.id = scriptId;
    scriptEl.type = 'application/ld+json';
    document.head.appendChild(scriptEl);
  }
  scriptEl.textContent = JSON.stringify(
    buildArticleJsonLd(entry, window.location.origin)
  );

  return () => {
    document.getElementById(scriptId)?.remove();
  };
}
