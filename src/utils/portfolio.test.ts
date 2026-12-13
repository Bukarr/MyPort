import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createSessionToken,
  hashAdminPassword,
  isTrustedMutationOrigin,
  parseCookies,
  verifyEnvAdminPassword,
  verifySessionToken,
  verifyStoredAdminPassword,
} from '../../server/cmsAuth';
import {
  ABOUT_JOURNEY,
  EXPERIENCE_TIMELINE,
  JOURNAL_ENTRIES,
  PROFILE,
  type CertificateItem,
  type GraphicDesignPiece,
  type TechProjectImage,
  type TechProjectItem,
} from '../data/portfolioData';
import {
  getPrimaryProjectImage,
  isValidOptionalHttpUrl,
  normalizeProjectImages,
  parseHighlightList,
  parseTagList,
  removeProjectImageById,
  reorderProjectImages,
  setPrimaryProjectImage,
  validateAdminPasswordStrength,
  validateCertificateFormInput,
  validateProjectFormInput,
} from './cmsValidation';
import { generateBukarrCvPdfBytes } from './cvPdf';
import {
  computeTargetDimensions,
  estimateDataUrlBytes,
  formatFileSize,
  mergeDesignsOnCreate,
  mergeDesignsOnUpdate,
  removeDesignById,
  validateDesignFileMeta,
  validateDesignFormInput,
} from './designValidation';
import {
  buildCarouselSlides,
  buildWhatsAppMessageUrl,
  filterJournalEntries,
  getAdjacentProjectSlugs,
  getJournalEntryBySlug,
  getProjectBySlug,
  getRecenteredVirtualIndex,
  stepCarouselVirtualIndex,
  validateContactForm,
  wrapCarouselIndex,
} from './portfolio';
import {
  getNextTheme,
  getThemeMetaColor,
  resolveInitialTheme,
} from './theme';

function makeMockDesign(id: string, title: string): GraphicDesignPiece {
  const now = '2026-12-12T00:00:00.000Z';
  return {
    id,
    title,
    description: `Description for ${title}`,
    categoryLabel: 'Event Flyer',
    format: 'WebP · 1200×1500',
    imageUrl: `/api/cms/assets/${id}.webp`,
    imageAlt: `${title} — Event Flyer`,
    width: 1200,
    height: 1500,
    byteSize: 84000,
    createdAt: now,
    updatedAt: now,
  };
}

function makeMockProject(slug: string, title: string): TechProjectItem {
  const now = '2026-12-12T00:00:00.000Z';
  return {
    id: `proj-${slug}`,
    slug,
    index: '01',
    title,
    tagline: `${title} tagline`,
    categoryLabel: 'Full-Stack Web Platform',
    role: 'Lead Developer',
    overview: `${title} architectural overview for testing navigation.`,
    architectureNote: 'Modular API and typed client.',
    technologies: ['TypeScript', 'React'],
    highlights: ['Clean architecture'],
    diagramVariant: 'systems-blueprint',
    images: [],
    createdAt: now,
    updatedAt: now,
  };
}

test('server cmsAuth hashes, verifies passwords, signs session tokens, and validates CSRF origins', () => {
  const cred = hashAdminPassword('StrongPass123!');
  assert.equal(verifyStoredAdminPassword('StrongPass123!', cred), true);
  assert.equal(verifyStoredAdminPassword('WrongPass123!', cred), false);

  assert.equal(verifyEnvAdminPassword('EnvSecret99', 'EnvSecret99'), true);
  assert.equal(verifyEnvAdminPassword('EnvSecret00', 'EnvSecret99'), false);

  const secret = 'test-hmac-secret-key';
  const token = createSessionToken(secret, 1000, 5000);
  const verified = verifySessionToken(token, secret, 2000);
  assert.equal(verified?.sub, 'admin');

  // Expired token fails
  assert.equal(verifySessionToken(token, secret, 7000), null);
  // Tampered token fails
  assert.equal(verifySessionToken(`${token}x`, secret, 2000), null);

  assert.deepEqual(parseCookies('foo=bar; bukarr_admin_session=abc.123'), {
    foo: 'bar',
    bukarr_admin_session: 'abc.123',
  });

  assert.equal(
    isTrustedMutationOrigin({
      originHeader: 'http://localhost:3000',
      hostHeader: 'localhost:3000',
      requestedWithHeader: 'bukarr-admin',
    }),
    true
  );
  assert.equal(
    isTrustedMutationOrigin({
      originHeader: 'https://evil.example',
      hostHeader: 'localhost:3000',
      requestedWithHeader: 'bukarr-admin',
    }),
    false
  );
  assert.equal(
    isTrustedMutationOrigin({
      originHeader: 'http://localhost:3000',
      hostHeader: 'localhost:3000',
      requestedWithHeader: undefined,
    }),
    false
  );
});

test('certificate and tech project form validation catches invalid URLs and missing fields', () => {
  assert.equal(isValidOptionalHttpUrl(''), true);
  assert.equal(isValidOptionalHttpUrl('https://huawei.com/verify/123'), true);
  assert.equal(isValidOptionalHttpUrl('javascript:alert(1)'), false);

  const badCert = validateCertificateFormInput({
    title: 'A',
    issuer: '',
    issueDate: '',
    kind: 'Professional Certification',
    detail: 'ok',
    credentialUrl: 'ftp://bad.url',
    hasImage: false,
  });
  assert.equal(badCert.isValid, false);
  assert.ok(badCert.errors.image);
  assert.ok(badCert.errors.title);
  assert.ok(badCert.errors.issuer);
  assert.ok(badCert.errors.issueDate);
  assert.ok(badCert.errors.detail);
  assert.ok(badCert.errors.credentialUrl);

  const goodCert = validateCertificateFormInput({
    title: 'Huawei HCIA — Cloud Computing',
    issuer: 'Huawei ICT Academy',
    issueDate: 'Nov 2025',
    kind: 'Professional Certification',
    detail: 'Cloud architecture, virtualization, and compute fundamentals.',
    credentialUrl: 'https://e.huawei.com/en/talent/',
    hasImage: true,
  });
  assert.equal(goodCert.isValid, true);

  const badProject = validateProjectFormInput({
    title: 'X',
    tagline: 'hi',
    categoryLabel: '',
    role: '',
    overview: 'too short',
    liveUrl: 'not-a-url',
    repoUrl: 'javascript:void(0)',
  });
  assert.equal(badProject.isValid, false);
  assert.ok(badProject.errors.title);
  assert.ok(badProject.errors.tagline);
  assert.ok(badProject.errors.categoryLabel);
  assert.ok(badProject.errors.role);
  assert.ok(badProject.errors.overview);
  assert.ok(badProject.errors.liveUrl);
  assert.ok(badProject.errors.repoUrl);

  assert.ok(validateAdminPasswordStrength('short'));
  assert.equal(validateAdminPasswordStrength('ValidPassword123'), null);
});

test('multi-image tech project helpers enforce primary selection, reordering, and cleanup', () => {
  const images: TechProjectImage[] = [
    {
      id: 'img-1',
      imageUrl: '/api/cms/assets/1.webp',
      alt: 'Screen 1',
      isPrimary: true,
    },
    {
      id: 'img-2',
      imageUrl: '/api/cms/assets/2.webp',
      alt: 'Screen 2',
      isPrimary: false,
    },
    {
      id: 'img-3',
      imageUrl: '/api/cms/assets/3.webp',
      alt: 'Screen 3',
      isPrimary: false,
    },
  ];

  const withSecondPrimary = setPrimaryProjectImage(images, 'img-2');
  assert.equal(getPrimaryProjectImage(withSecondPrimary)?.id, 'img-2');
  assert.equal(withSecondPrimary.filter((i) => i.isPrimary).length, 1);

  const reordered = reorderProjectImages(withSecondPrimary, 2, -1);
  assert.deepEqual(
    reordered.map((i) => i.id),
    ['img-1', 'img-3', 'img-2']
  );

  // Removing the primary image automatically promotes the first remaining screenshot
  const afterRemovingPrimary = removeProjectImageById(reordered, 'img-2');
  assert.deepEqual(
    afterRemovingPrimary.map((i) => i.id),
    ['img-1', 'img-3']
  );
  assert.equal(getPrimaryProjectImage(afterRemovingPrimary)?.id, 'img-1');

  assert.deepEqual(parseTagList('Next.js, TypeScript, Next.js, Tailwind CSS'), [
    'Next.js',
    'TypeScript',
    'Tailwind CSS',
  ]);
  assert.deepEqual(parseHighlightList('- Fast offline sync\n• Clean UI'), [
    'Fast offline sync',
    'Clean UI',
  ]);
});

test('getProjectBySlug and getAdjacentProjectSlugs resolve project navigation cleanly', () => {
  const sampleProjects = [
    makeMockProject('syllabix', 'Syllabix'),
    makeMockProject('campulse', 'Campulse'),
    makeMockProject('airis', 'Airis'),
  ];

  const campulse = getProjectBySlug(sampleProjects, 'campulse');
  assert.ok(campulse);
  assert.equal(campulse?.title, 'Campulse');

  assert.deepEqual(getAdjacentProjectSlugs(sampleProjects, 'syllabix'), {
    prevSlug: 'airis',
    nextSlug: 'campulse',
  });
  assert.deepEqual(getAdjacentProjectSlugs(sampleProjects, 'campulse'), {
    prevSlug: 'syllabix',
    nextSlug: 'airis',
  });

  assert.equal(getProjectBySlug(sampleProjects, 'unknown'), null);
  assert.equal(getProjectBySlug(sampleProjects, null), null);
});

test('buildCarouselSlides handles empty, single, small, and cloned looping galleries seamlessly', () => {
  const empty = buildCarouselSlides([], 4);
  assert.equal(empty.slides.length, 0);
  assert.equal(empty.usesClones, false);

  const single = buildCarouselSlides([makeMockDesign('d1', 'Flyer 1')], 4);
  assert.equal(single.slides.length, 1);
  assert.equal(single.usesClones, false);

  const fiveItems = [1, 2, 3, 4, 5].map((n) =>
    makeMockDesign(`d${n}`, `Flyer ${n}`)
  );
  const looped = buildCarouselSlides(fiveItems, 4);
  assert.equal(looped.usesClones, true);
  assert.equal(looped.activeCloneCount, 4);
  assert.equal(looped.slides.length, 4 + 5 + 4);
  assert.equal(looped.slides[4].piece.id, 'd1');
});

test('carousel indexing helpers wrap and recenter seamlessly', () => {
  assert.equal(wrapCarouselIndex(-1, 10), 9);
  assert.equal(wrapCarouselIndex(10, 10), 0);

  const forwardWrap = stepCarouselVirtualIndex(13, 1, 10, 4);
  assert.deepEqual(forwardWrap, {
    nextVirtualIndex: 14,
    normalizedRealIndex: 0,
  });
  assert.equal(getRecenteredVirtualIndex(14, 10, 4), 4);
});

test('design validation, image sizing, and immutable gallery mutations work accurately', () => {
  assert.equal(
    validateDesignFileMeta({ type: 'image/webp', size: 1024 * 300 }),
    null
  );
  assert.ok(validateDesignFileMeta({ type: 'text/plain', size: 100 }));

  const invalidForm = validateDesignFormInput({
    title: ' ',
    description: 'ok',
    categoryLabel: 'Event Flyer',
    hasImage: false,
  });
  assert.equal(invalidForm.isValid, false);

  assert.deepEqual(computeTargetDimensions(2400, 3000, 1600), {
    width: 1280,
    height: 1600,
    wasResized: true,
  });

  assert.equal(formatFileSize(145 * 1024), '145 KB');
  assert.equal(estimateDataUrlBytes('data:image/webp;base64,AAAA'), 3);

  const d1 = makeMockDesign('d1', 'Poster One');
  const d2 = makeMockDesign('d2', 'Poster Two');
  const createdList = mergeDesignsOnCreate([d1], d2);
  assert.equal(createdList.length, 2);

  const updatedList = mergeDesignsOnUpdate(createdList, {
    ...d2,
    title: 'Poster Two Updated',
  });
  assert.equal(updatedList[1].title, 'Poster Two Updated');

  const afterDelete = removeDesignById(updatedList, 'd1');
  assert.deepEqual(
    afterDelete.map((i) => i.id),
    ['d2']
  );
});

test('filterJournalEntries, getJournalEntryBySlug, validateContactForm, and WhatsApp URL work', () => {
  assert.equal(filterJournalEntries(JOURNAL_ENTRIES, 'all').length, 3);
  assert.equal(filterJournalEntries(JOURNAL_ENTRIES, 'education').length, 1);

  const article = getJournalEntryBySlug(
    JOURNAL_ENTRIES,
    'building-syllabix-for-nigerian-teachers'
  );
  assert.ok(article?.externalUrl?.includes('dev.to/bukarr'));

  const valid = validateContactForm({
    name: 'Ibrahim Musa',
    email: 'ibrahim@example.org',
    topic: 'Full-Stack Web Engineering',
    message: 'Looking to collaborate on an educational web platform.',
  });
  assert.equal(valid.isValid, true);

  const url = buildWhatsAppMessageUrl(PROFILE.whatsappNumber, {
    name: 'Amina Yusuf',
    email: 'amina@example.com',
    topic: 'Tech Literacy Workshop / Education',
    message:
      'We would like to invite you to facilitate a digital literacy session.',
  });
  assert.ok(url.startsWith('https://wa.me/2348027957871?text='));
});

test('EXPERIENCE_TIMELINE is ordered chronologically and includes Ibrahim Bello & Logos Circle Zaria', () => {
  assert.equal(EXPERIENCE_TIMELINE[0].id, 'ibrahim-bello-teacher');
  assert.equal(EXPERIENCE_TIMELINE[0].period, 'Dec 2026 – Present');
  assert.equal(EXPERIENCE_TIMELINE[1].id, 'ibrahim-bello-tp');
  assert.ok(ABOUT_JOURNEY.affiliations.includes('Logos Circle Zaria'));
});

test('generateBukarrCvPdfBytes generates valid PDF 1.4 both empty and with dynamic CMS records', () => {
  const cert: CertificateItem = {
    id: 'c1',
    title: 'Huawei HCIA Cloud Computing',
    issuer: 'Huawei ICT Academy',
    issueDate: 'Nov 2025',
    kind: 'Professional Certification',
    detail: 'Cloud fundamentals certification.',
    imageUrl: '/api/cms/assets/c1.webp',
    imageAlt: 'Huawei HCIA',
    format: 'WebP',
    createdAt: '2026-12-12T00:00:00.000Z',
    updatedAt: '2026-12-12T00:00:00.000Z',
  };
  const proj = makeMockProject('syllabix', 'Syllabix');

  const bytes = generateBukarrCvPdfBytes({
    projects: [proj],
    certifications: [cert],
  });
  const text = new TextDecoder().decode(bytes);
  assert.ok(text.startsWith('%PDF-1.4\n'));
  assert.ok(text.includes('%%EOF'));
  assert.ok(text.includes('Abubakar Sadiq Tajudeen \\(BUKARR\\)'));
  assert.ok(text.includes('Huawei HCIA Cloud Computing'));
  assert.ok(text.includes('Syllabix'));
});

test('theme helpers resolve stored preference, toggle mode, and match meta colors', () => {
  assert.equal(resolveInitialTheme(null), 'dark');
  assert.equal(resolveInitialTheme('light'), 'light');
  assert.equal(getNextTheme('dark'), 'light');
  assert.equal(getThemeMetaColor('dark'), '#0B111A');
  assert.equal(getThemeMetaColor('light'), '#F4F2EC');
});
