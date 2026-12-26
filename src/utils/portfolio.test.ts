import test from 'node:test';
import assert from 'node:assert/strict';
import { serverTimestamp, Timestamp } from 'firebase/firestore';
import {
  ABOUT_JOURNEY,
  DEFAULT_PROFILE_CONTENT,
  EXPERIENCE_TIMELINE,
  GRAPHIC_DESIGN_CATEGORIES,
  GROWING_INTERESTS,
  JOURNAL_ENTRIES,
  PROFILE,
  TECH_STACK,
  type CertificateItem,
  type GraphicDesignPiece,
  type JournalEntry,
  type TechProjectImage,
  type TechProjectItem,
} from '../data/portfolioData';
import {
  buildCertificateRecord,
  buildCustomCvRecord,
  buildDesignRecord,
  buildDisplayPictureRecord,
  buildJournalRecord,
  buildProjectRecord,
  buildUpdatedJournalRecord,
  hashPasscode,
  joinStringChunks,
  reindexProjects,
  sanitizeFirestoreId,
  splitStringIntoChunks,
  stripUndefinedDeep,
  verifyPasscode,
} from './cmsStorage';
import {
  buildDesignShareUrl,
  buildJournalShareUrl,
  buildProjectShareUrl,
  decodeJournalFromHash,
  extractJournalSlugFromPath,
  extractShareParams,
  filterPublishedItems,
  getPrimaryProjectImage,
  isSafeContactHref,
  isValidOptionalHttpUrl,
  MAX_CV_BYTES,
  normalizeProjectImages,
  parseHighlightList,
  parseParagraphs,
  parseTagList,
  removeProjectImageById,
  reorderListItems,
  reorderProjectImages,
  sanitizeEditableProfileContent,
  setPrimaryProjectImage,
  validateAdminPasswordStrength,
  validateCertificateFormInput,
  validateJournalFormInput,
  validatePortfolioBackupSnapshot,
  validateProjectFormInput,
} from './cmsValidation';
import { buildVCardContent } from './vcard';
import {
  buildAbsoluteUrl,
  buildArticleJsonLd,
  buildPersonJsonLd,
  buildRobotsDirective,
  DEFAULT_SITE_DESCRIPTION,
  DEFAULT_SITE_TITLE,
  PRIVATE_ROBOTS_DIRECTIVE,
  PUBLIC_ROBOTS_DIRECTIVE,
} from './seo';
import { parseInlineMarkdown, parseRichArticleBlocks } from './richText';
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

const SAMPLE_DATA_URL = 'data:image/webp;base64,UklGRh4AAABXRUJQVlA4TBEAAAAvAAAAAAfQ//73v/+BiOh/AAA=';

function makeMockDesign(id: string, title: string): GraphicDesignPiece {
  const now = '2026-12-12T00:00:00.000Z';
  return {
    id,
    title,
    description: `Description for ${title}`,
    categoryLabel: 'Event Flyer',
    format: 'WebP · 1200×1500',
    imageUrl: SAMPLE_DATA_URL,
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
    architectureNote: 'Modular browser-local architecture.',
    technologies: ['TypeScript', 'React'],
    highlights: ['Clean architecture'],
    diagramVariant: 'systems-blueprint',
    images: [],
    createdAt: now,
    updatedAt: now,
  };
}

test('frontend Web Crypto passcode hashing and CMS record builders validate and normalize records', async () => {
  const record = await hashPasscode('StrongPass123!', 1000);
  assert.equal(await verifyPasscode('StrongPass123!', record), true);
  assert.equal(await verifyPasscode('WrongPass123!', record), false);

  const design = buildDesignRecord({
    title: 'DevFest Poster',
    description: 'Editorial poster for GDG Zaria community summit.',
    categoryLabel: 'Event Flyer',
    format: 'WebP · 1200×1500',
    imageDataUrl: SAMPLE_DATA_URL,
  });
  assert.equal(design.title, 'DevFest Poster');
  assert.ok(design.imageUrl.startsWith('data:image/webp;base64,'));

  const cert = buildCertificateRecord({
    title: 'Huawei HCIA Cloud Computing',
    issuer: 'Huawei ICT Academy',
    issueDate: 'Nov 2025',
    kind: 'Professional Certification',
    detail: 'Cloud compute, virtualization, and network infrastructure.',
    imageDataUrl: SAMPLE_DATA_URL,
  });
  assert.equal(cert.issuer, 'Huawei ICT Academy');

  const p1 = buildProjectRecord(
    {
      title: 'Syllabix',
      tagline: 'Offline lesson workspace for Nigerian teachers',
      categoryLabel: 'Full-Stack Web Platform',
      role: 'Lead Developer',
      overview: 'Structured offline-first workspace for drafting and exporting teaching materials.',
      technologies: ['React', 'TypeScript'],
      highlights: ['Offline local storage'],
      diagramVariant: 'systems-blueprint',
      images: [
        { imageDataUrl: SAMPLE_DATA_URL, isPrimary: false },
        { imageDataUrl: SAMPLE_DATA_URL, isPrimary: true },
      ],
    },
    []
  );
  const p2 = buildProjectRecord(
    {
      title: 'Syllabix',
      tagline: 'Second edition workspace for school curriculum planning',
      categoryLabel: 'Full-Stack Web Platform',
      role: 'Lead Developer',
      overview: 'Second project with duplicate title generates unique slug automatically.',
      technologies: ['React'],
      highlights: [],
      diagramVariant: 'typography-grid',
      images: [],
    },
    [p1]
  );

  assert.equal(p1.slug, 'syllabix');
  assert.equal(p2.slug, 'syllabix-2');
  assert.equal(p1.images[1].isPrimary, true);
  assert.deepEqual(
    reindexProjects([p2]).map((p) => p.index),
    ['01']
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
      imageUrl: SAMPLE_DATA_URL,
      alt: 'Screen 1',
      isPrimary: true,
    },
    {
      id: 'img-2',
      imageUrl: SAMPLE_DATA_URL,
      alt: 'Screen 2',
      isPrimary: false,
    },
    {
      id: 'img-3',
      imageUrl: SAMPLE_DATA_URL,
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

  assert.deepEqual(parseTagList('React, TypeScript, React, Python'), [
    'React',
    'TypeScript',
    'Python',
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
  assert.equal(JOURNAL_ENTRIES.length, 0);

  const sampleJournal: JournalEntry[] = [
    buildJournalRecord(
      {
        title: 'Teaching Digital Foundations in Zaria',
        topic: 'education',
        publishedLabel: 'Dec 2026',
        summary: 'Practical notes from secondary classroom computing lessons.',
        content: 'First paragraph about classroom clarity.\n\nSecond paragraph about hands-on exercises.',
      },
      []
    ),
    buildJournalRecord(
      {
        title: 'Practical Python Workflows for AI & ML',
        topic: 'ai',
        publishedLabel: 'Nov 2026',
        summary: 'Exploring foundational machine learning ideas with Python.',
        content: 'Introduction to Python scripts and data preparation.\n\nExperimenting with applied Gemma ideas.',
        externalUrl: 'https://dev.to/bukarr/python-ai-ml',
        externalLabel: 'Read on DEV',
      },
      []
    ),
    buildJournalRecord(
      {
        title: 'Cloud Storage Fundamentals',
        topic: 'cloud',
        publishedLabel: 'Oct 2026',
        summary: 'Core cloud compute and storage notes from HCIA study.',
        content: 'Understanding compute instances, buckets, and resilient web hosting.',
      },
      []
    ),
  ];

  assert.equal(filterJournalEntries(sampleJournal, 'all').length, 3);
  assert.equal(filterJournalEntries(sampleJournal, 'education').length, 1);
  assert.equal(filterJournalEntries(sampleJournal, 'ai').length, 1);
  assert.equal(filterJournalEntries(sampleJournal, 'cloud').length, 1);

  const article = getJournalEntryBySlug(
    sampleJournal,
    'practical-python-workflows-for-ai-ml'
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

test('Journal CMS validation, slug uniqueness, and UTF-8 share link round-trip work accurately', () => {
  const bad = validateJournalFormInput({
    title: 'Hi',
    topic: 'unknown',
    publishedLabel: '',
    summary: 'Short',
    content: 'Too short',
    externalUrl: 'javascript:alert(1)',
  });
  assert.equal(bad.isValid, false);
  assert.ok(bad.errors.title);
  assert.ok(bad.errors.topic);
  assert.ok(bad.errors.publishedLabel);
  assert.ok(bad.errors.summary);
  assert.ok(bad.errors.content);
  assert.ok(bad.errors.externalUrl);

  assert.deepEqual(parseParagraphs('One\r\n\r\nTwo\n\nThree'), [
    'One',
    'Two',
    'Three',
  ]);

  const first = buildJournalRecord(
    {
      title: 'Building with Gemma & Python — Zaria Notes',
      topic: 'ai',
      publishedLabel: 'Dec 2026',
      summary: 'Notes from exploring AI & ML workflows with students in Zaria.',
      content: 'Paragraph one with punctuation: — “clarity” & empathy!\n\nParagraph two about cloud & AI.',
      externalUrl: 'https://dev.to/bukarr/gemma-notes',
      externalLabel: 'Read on DEV',
    },
    []
  );
  const duplicate = buildJournalRecord(
    {
      title: 'Building with Gemma & Python — Zaria Notes',
      topic: 'ai',
      publishedLabel: 'Dec 2026',
      summary: 'Follow-up post sharing updated results and examples.',
      content: 'Detailed follow-up paragraph explaining lessons learned.',
    },
    [first]
  );

  assert.equal(duplicate.slug, `${first.slug}-2`);

  const updated = buildUpdatedJournalRecord(
    first,
    {
      title: 'Building with Gemma & Python — Zaria Notes',
      topic: 'cloud',
      publishedLabel: 'Dec 2026',
      summary: 'Updated summary covering cloud deployment alongside AI & ML.',
      content: 'Updated paragraph one.\n\nUpdated paragraph two.',
    },
    [first, duplicate]
  );
  assert.equal(updated.slug, first.slug);
  assert.equal(updated.topic, 'cloud');
  assert.equal(updated.topicLabel, 'Cloud Engineering');

  const shareUrl = buildJournalShareUrl(first, 'https://example.com');
  const parsed = new URL(shareUrl);
  assert.equal(extractJournalSlugFromPath(parsed.pathname), first.slug);

  const decoded = decodeJournalFromHash(parsed.hash);
  assert.ok(decoded);
  assert.equal(decoded?.title, first.title);
  assert.equal(decoded?.topic, 'ai');
  assert.deepEqual(decoded?.paragraphs, first.paragraphs);
  assert.equal(decoded?.externalUrl, first.externalUrl);

  assert.equal(decodeJournalFromHash('#post=not-valid-base64!!!'), null);
  assert.equal(decodeJournalFromHash('#other=123'), null);
  assert.equal(extractJournalSlugFromPath('/admin'), null);
});

test('Profile facts match verified background, stack, roles, and growing interests', () => {
  assert.deepEqual(TECH_STACK, [
    'HTML/CSS',
    'JavaScript',
    'TypeScript',
    'React',
    'Node',
    'Python',
  ]);
  assert.equal(GRAPHIC_DESIGN_CATEGORIES.includes('Brand Identity' as never), false);

  assert.equal(ABOUT_JOURNEY.education.length, 1);
  assert.ok(ABOUT_JOURNEY.education[0].credential.includes('NCE'));
  assert.equal(ABOUT_JOURNEY.education[0].period, 'Completed');
  assert.equal(
    ABOUT_JOURNEY.affiliations.some((item) => /plogging/i.test(item)),
    false
  );
  assert.ok(ABOUT_JOURNEY.affiliations.includes('Logos Circle Zaria'));

  assert.equal(
    GROWING_INTERESTS.some((item) => /web3/i.test(item.title)),
    false
  );
  assert.deepEqual(
    GROWING_INTERESTS.map((item) => item.title),
    ['AI & Machine Learning', 'Cloud Engineering']
  );

  assert.equal(EXPERIENCE_TIMELINE[0].id, 'ibrahim-bello-teacher');
  assert.equal(EXPERIENCE_TIMELINE[0].period, 'Dec 2026 – Present');
  assert.equal(EXPERIENCE_TIMELINE[1].id, 'ibrahim-bello-tp');

  const nacos = EXPERIENCE_TIMELINE.find(
    (entry) => entry.id === 'nacos-organizing-secretary'
  );
  assert.equal(nacos?.role, 'Organizing Secretary');
  assert.ok(nacos?.location.includes('FUE Zaria'));

  const alManhaj = EXPERIENCE_TIMELINE.find(
    (entry) => entry.id === 'al-manhaj-instructor'
  );
  assert.equal(alManhaj?.period, '2022 – 2026');
  assert.equal(alManhaj?.role, 'Basic STEM Teacher');
  assert.ok(alManhaj?.description.toLowerCase().includes('primary students'));
  assert.ok(alManhaj?.description.includes('Basic STEM'));

  const advocacy = EXPERIENCE_TIMELINE.find(
    (entry) => entry.id === 'community-advocacy'
  );
  assert.equal(advocacy?.period, '2025 – Present');

  const classRep = EXPERIENCE_TIMELINE.find(
    (entry) => entry.id === 'fue-class-rep'
  );
  assert.equal(classRep?.period, '2022 – 2026');
  assert.ok(classRep?.role.includes('Computer Science / Integrated Science'));

  const dp = buildDisplayPictureRecord({
    imageDataUrl: SAMPLE_DATA_URL,
    caption: 'Abubakar Sadiq Tajudeen · Zaria',
  });
  assert.equal(dp.id, 'hero-display-picture');
  assert.equal(dp.caption, 'Abubakar Sadiq Tajudeen · Zaria');
  assert.ok(dp.imageAlt.includes('Abubakar Sadiq Tajudeen'));
  const dpUpdated = buildDisplayPictureRecord({ caption: 'Updated caption' }, dp);
  assert.equal(dpUpdated.imageUrl, SAMPLE_DATA_URL);
  assert.equal(dpUpdated.caption, 'Updated caption');
  assert.throws(() => buildDisplayPictureRecord({ imageDataUrl: 'invalid' }));
});

test('generateBukarrCvPdfBytes generates valid PDF 1.4 both empty and with dynamic CMS records', () => {
  const cert: CertificateItem = {
    id: 'c1',
    title: 'Huawei HCIA Cloud Computing',
    issuer: 'Huawei ICT Academy',
    issueDate: 'Nov 2025',
    kind: 'Professional Certification',
    detail: 'Cloud fundamentals certification.',
    imageUrl: SAMPLE_DATA_URL,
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

test('rich text parser handles headings, inline formatting, lists, quotes, and blocks unsafe links', () => {
  const inline = parseInlineMarkdown(
    'Use **bold**, *italic*, `npm run build`, [docs](https://example.com), and [bad](javascript:alert(1)).'
  );
  assert.ok(inline.some((t) => t.type === 'bold' && t.value === 'bold'));
  assert.ok(inline.some((t) => t.type === 'italic' && t.value === 'italic'));
  assert.ok(inline.some((t) => t.type === 'code' && t.value === 'npm run build'));
  assert.ok(
    inline.some((t) => t.type === 'link' && t.href === 'https://example.com')
  );
  assert.equal(
    inline.some((t) => t.type === 'link' && t.href.startsWith('javascript:')),
    false
  );

  const blocks = parseRichArticleBlocks([
    '## Main Section',
    '### Sub Section',
    '> Empathy first.',
    '- Point A\n- Point B',
    'Closing note.',
  ]);
  assert.deepEqual(
    blocks.map((b) => b.type),
    ['h2', 'h3', 'blockquote', 'ul', 'paragraph']
  );
  assert.equal(blocks[3].type === 'ul' ? blocks[3].items.length : 0, 2);
});

test('backup snapshot validator, custom CV record builder, reorder helper, and share URL helpers work cleanly', () => {
  const samplePdf = 'data:application/pdf;base64,JVBERi0xLjQK';
  const cv = buildCustomCvRecord({
    fileName: 'Abubakar-CV.pdf',
    dataUrl: samplePdf,
    byteSize: 120_000,
  });
  assert.equal(cv.id, 'custom-cv');
  assert.equal(cv.fileName, 'Abubakar-CV.pdf');
  assert.throws(() =>
    buildCustomCvRecord({
      fileName: 'resume.txt',
      dataUrl: samplePdf,
      byteSize: 120_000,
    })
  );
  assert.throws(() =>
    buildCustomCvRecord({
      fileName: 'huge.pdf',
      dataUrl: samplePdf,
      byteSize: MAX_CV_BYTES + 10,
    })
  );

  const valid = validatePortfolioBackupSnapshot({
    version: 1,
    exportedAt: '2026-12-19T00:00:00.000Z',
    designs: [makeMockDesign('d1', 'Flyer 1')],
    certificates: [],
    projects: [makeMockProject('syllabix', 'Syllabix')],
    journal: [],
    displayPicture: null,
    customCv: cv,
  });
  assert.equal(valid.valid, true);
  if (valid.valid) {
    assert.equal(valid.snapshot.designs.length, 1);
    assert.equal(valid.snapshot.customCv?.fileName, 'Abubakar-CV.pdf');
  }

  assert.equal(validatePortfolioBackupSnapshot({ version: 2 }).valid, false);
  assert.equal(validatePortfolioBackupSnapshot(null).valid, false);

  assert.deepEqual(reorderListItems(['a', 'b', 'c'], 2, -1), ['a', 'c', 'b']);
  assert.deepEqual(reorderListItems(['a', 'b', 'c'], 0, -1), ['a', 'b', 'c']);

  const projectUrl = buildProjectShareUrl('syllabix', 'https://bukarr.dev');
  const designUrl = buildDesignShareUrl('design-123', 'https://bukarr.dev');
  assert.equal(
    extractShareParams(new URL(projectUrl).search).projectSlug,
    'syllabix'
  );
  assert.equal(
    extractShareParams(new URL(designUrl).search).designId,
    'design-123'
  );
});

test('vCard builder, draft filtering, safe contact links, and profile content sanitization work properly', () => {
  // vCard 3.0 output
  const vcard = buildVCardContent({
    ...DEFAULT_PROFILE_CONTENT,
    email: 'test@example.com',
    whatsappNumber: '2348027957871',
    location: 'Zaria, Kaduna State, Nigeria',
    directChannels: [
      { label: 'GitHub', value: '@Bukarr', href: 'https://github.com/Bukarr' },
      { label: 'Bad', value: 'bad', href: 'javascript:alert(1)' },
    ],
  });
  assert.ok(vcard.startsWith('BEGIN:VCARD\r\nVERSION:3.0\r\n'));
  assert.ok(vcard.includes('EMAIL;TYPE=INTERNET:test@example.com'));
  assert.ok(vcard.includes('TEL;TYPE=CELL,VOICE:+2348027957871'));
  assert.ok(vcard.includes('URL:https://github.com/Bukarr'));
  assert.equal(vcard.includes('javascript:'), false);
  assert.ok(vcard.endsWith('END:VCARD\r\n'));

  // Draft filtering keeps items with published undefined or true, hides false
  const mixed = [
    { id: '1', published: true },
    { id: '2' },
    { id: '3', published: false },
  ];
  assert.deepEqual(
    filterPublishedItems(mixed).map((item) => item.id),
    ['1', '2']
  );

  // Safe contact href checks
  assert.equal(isSafeContactHref('mailto:a@b.com'), true);
  assert.equal(isSafeContactHref('tel:+2348027957871'), true);
  assert.equal(isSafeContactHref('https://github.com/Bukarr'), true);
  assert.equal(isSafeContactHref('javascript:alert(1)'), false);
  assert.equal(isSafeContactHref('data:text/html,<script>'), false);

  // Sanitization drops unsafe links, deduplicates stack, trims whitespace, falls back on invalid
  const sanitized = sanitizeEditableProfileContent({
    ...DEFAULT_PROFILE_CONTENT,
    availabilityEnabled: true,
    availabilityText: '  Open for full-stack roles  ',
    headline: '  Custom Headline  ',
    techStack: ['React', 'react', 'Python', '  '],
    directChannels: [
      { label: 'GitHub', value: '@Bukarr', href: 'https://github.com/Bukarr' },
      { label: 'Injected', value: 'x', href: 'javascript:alert(1)' },
    ],
  });
  assert.ok(sanitized);
  assert.equal(sanitized.availabilityEnabled, true);
  assert.equal(sanitized.availabilityText, 'Open for full-stack roles');
  assert.equal(sanitized.headline, 'Custom Headline');
  assert.deepEqual(sanitized.techStack, ['React', 'Python']);
  assert.equal(sanitized.directChannels.length, 1);
  assert.equal(sanitized.directChannels[0].label, 'GitHub');

  // Backup snapshot with profileContent round-trips through validator
  const snapshotWithProfile = validatePortfolioBackupSnapshot({
    version: 1,
    exportedAt: '2026-12-19T12:00:00.000Z',
    designs: [],
    certificates: [],
    projects: [],
    journal: [],
    displayPicture: null,
    customCv: null,
    profileContent: sanitized,
  });
  assert.equal(snapshotWithProfile.valid, true);
  if (snapshotWithProfile.valid) {
    assert.equal(
      snapshotWithProfile.snapshot.profileContent?.headline,
      'Custom Headline'
    );
    assert.equal(
      snapshotWithProfile.snapshot.profileContent?.availabilityEnabled,
      true
    );
  }
});

test('SEO helpers generate search-engine-ready title, description, robots directives, and Schema.org JSON-LD', () => {
  assert.ok(DEFAULT_SITE_TITLE.length >= 30 && DEFAULT_SITE_TITLE.length <= 65);
  assert.ok(DEFAULT_SITE_TITLE.includes('Abubakar Sadiq Tajudeen'));
  assert.ok(DEFAULT_SITE_TITLE.includes('BUKARR'));
  assert.ok(
    DEFAULT_SITE_DESCRIPTION.length >= 120 &&
      DEFAULT_SITE_DESCRIPTION.length <= 160
  );
  assert.ok(DEFAULT_SITE_DESCRIPTION.includes('Zaria'));
  assert.ok(DEFAULT_SITE_DESCRIPTION.includes('Technology Educator'));

  assert.equal(
    buildAbsoluteUrl('https://bukarr.dev/', '/assets/brand/og-cover.jpg'),
    'https://bukarr.dev/assets/brand/og-cover.jpg'
  );
  assert.equal(buildRobotsDirective('/'), PUBLIC_ROBOTS_DIRECTIVE);
  assert.equal(
    buildRobotsDirective('/journal/my-post'),
    PUBLIC_ROBOTS_DIRECTIVE
  );
  assert.equal(buildRobotsDirective('/admin'), PRIVATE_ROBOTS_DIRECTIVE);
  assert.equal(buildRobotsDirective('/admin/settings'), PRIVATE_ROBOTS_DIRECTIVE);

  const graphDoc = buildPersonJsonLd('https://bukarr.dev', DEFAULT_PROFILE_CONTENT) as {
    '@graph': Array<Record<string, unknown>>;
  };
  assert.equal(graphDoc['@graph'].length, 3);
  const person = graphDoc['@graph'].find((node) => node['@type'] === 'Person');
  assert.ok(person);
  assert.equal(person.name, 'Abubakar Sadiq Tajudeen');
  assert.deepEqual(person.alternateName, ['BUKARR', 'Bukarr']);
  assert.equal(person.image, 'https://bukarr.dev/assets/brand/og-cover.jpg');
  assert.ok(Array.isArray(person.sameAs) && person.sameAs.length >= 2);
  assert.ok(
    Array.isArray(person.knowsAbout) &&
      person.knowsAbout.includes('STEM Education')
  );

  const article = buildJournalRecord(
    {
      title: 'Teaching Basic STEM in Zaria',
      topic: 'education',
      publishedLabel: 'Dec 2026',
      summary: 'Classroom notes on teaching foundational STEM concepts to primary learners.',
      content: 'Hands-on exercises make foundational computing concepts clear and memorable.',
    },
    []
  );
  const articleSchema = buildArticleJsonLd(article, 'https://bukarr.dev');
  assert.equal(articleSchema['@type'], 'BlogPosting');
  assert.equal(articleSchema.headline, article.title);
  assert.equal(
    articleSchema.url,
    `https://bukarr.dev/journal/${article.slug}`
  );
});

test('Firestore helpers chunk CV data safely, strip undefined deeply, and sanitize document IDs', () => {
  const sample = 'ABCDEFGHIJ'.repeat(12);
  const chunks = splitStringIntoChunks(sample, 25);
  assert.equal(chunks.length, 5);
  assert.equal(chunks[0].length, 25);
  assert.equal(joinStringChunks(chunks), sample);
  assert.deepEqual(splitStringIntoChunks('', 10), []);

  const sentinel = serverTimestamp();
  const createdTs = Timestamp.now();
  const cleaned = stripUndefinedDeep({
    title: 'Hello',
    optional: undefined,
    nested: { keep: 1, drop: undefined },
    list: [{ a: 1, b: undefined }],
    serverCreatedAt: createdTs,
    serverUpdatedAt: sentinel,
  });
  assert.equal(cleaned.title, 'Hello');
  assert.deepEqual(cleaned.nested, { keep: 1 });
  assert.deepEqual(cleaned.list, [{ a: 1 }]);
  assert.equal('optional' in cleaned, false);
  assert.equal(cleaned.serverCreatedAt, createdTs);
  assert.equal(cleaned.serverUpdatedAt, sentinel);
  assert.ok(cleaned.serverCreatedAt instanceof Timestamp);

  assert.equal(sanitizeFirestoreId('proj/123 test!'), 'proj-123-test-');
  assert.ok(sanitizeFirestoreId('a'.repeat(200)).length <= 120);
});
