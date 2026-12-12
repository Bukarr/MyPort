import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ABOUT_JOURNEY,
  CERTIFICATIONS_AND_RECOGNITION,
  EXPERIENCE_TIMELINE,
  JOURNAL_ENTRIES,
  PROFILE,
  SELECTED_PROJECTS,
  type GraphicDesignPiece,
} from '../data/portfolioData';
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
    imageUrl: `/api/designs/assets/${id}.webp`,
    imageAlt: `${title} — Event Flyer`,
    width: 1200,
    height: 1500,
    byteSize: 84000,
    createdAt: now,
    updatedAt: now,
  };
}

test('SELECTED_PROJECTS strictly showcases only Syllabix, Campulse, and Airis', () => {
  const slugs = SELECTED_PROJECTS.map((p) => p.slug);
  assert.deepEqual(slugs, ['syllabix', 'campulse', 'airis']);
  assert.equal(SELECTED_PROJECTS.length, 3);
});

test('getProjectBySlug and getAdjacentProjectSlugs resolve project navigation cleanly', () => {
  const campulse = getProjectBySlug(SELECTED_PROJECTS, 'campulse');
  assert.ok(campulse);
  assert.equal(campulse?.title, 'Campulse');

  assert.deepEqual(getAdjacentProjectSlugs(SELECTED_PROJECTS, 'syllabix'), {
    prevSlug: 'airis',
    nextSlug: 'campulse',
  });
  assert.deepEqual(getAdjacentProjectSlugs(SELECTED_PROJECTS, 'campulse'), {
    prevSlug: 'syllabix',
    nextSlug: 'airis',
  });

  assert.equal(getProjectBySlug(SELECTED_PROJECTS, 'meshpay'), null);
  assert.equal(getProjectBySlug(SELECTED_PROJECTS, 'aura'), null);
  assert.equal(getProjectBySlug(SELECTED_PROJECTS, null), null);
});

test('buildCarouselSlides handles empty, single, small, and cloned looping galleries seamlessly', () => {
  const empty = buildCarouselSlides([], 4);
  assert.equal(empty.slides.length, 0);
  assert.equal(empty.usesClones, false);
  assert.equal(empty.activeCloneCount, 0);

  const single = buildCarouselSlides([makeMockDesign('d1', 'Flyer 1')], 4);
  assert.equal(single.slides.length, 1);
  assert.equal(single.usesClones, false);
  assert.equal(single.activeCloneCount, 0);

  const three = buildCarouselSlides(
    [
      makeMockDesign('d1', 'Flyer 1'),
      makeMockDesign('d2', 'Flyer 2'),
      makeMockDesign('d3', 'Flyer 3'),
    ],
    4
  );
  assert.equal(three.slides.length, 3);
  assert.equal(three.usesClones, false);
  assert.deepEqual(stepCarouselVirtualIndex(2, 1, 3, 0), {
    nextVirtualIndex: 0,
    normalizedRealIndex: 0,
  });

  const fiveItems = [1, 2, 3, 4, 5].map((n) =>
    makeMockDesign(`d${n}`, `Flyer ${n}`)
  );
  const looped = buildCarouselSlides(fiveItems, 4);
  assert.equal(looped.usesClones, true);
  assert.equal(looped.activeCloneCount, 4);
  assert.equal(looped.slides.length, 4 + 5 + 4);
  assert.equal(looped.slides[0].isClone, true);
  assert.equal(looped.slides[4].isClone, false);
  assert.equal(looped.slides[4].piece.id, 'd1');
});

test('carousel indexing helpers wrap and recenter seamlessly', () => {
  assert.equal(wrapCarouselIndex(-1, 10), 9);
  assert.equal(wrapCarouselIndex(10, 10), 0);
  assert.equal(wrapCarouselIndex(13, 10), 3);

  const forwardWrap = stepCarouselVirtualIndex(13, 1, 10, 4);
  assert.deepEqual(forwardWrap, {
    nextVirtualIndex: 14,
    normalizedRealIndex: 0,
  });
  assert.equal(getRecenteredVirtualIndex(14, 10, 4), 4);

  const backwardWrap = stepCarouselVirtualIndex(4, -1, 10, 4);
  assert.deepEqual(backwardWrap, {
    nextVirtualIndex: 3,
    normalizedRealIndex: 9,
  });
  assert.equal(getRecenteredVirtualIndex(3, 10, 4), 13);

  assert.equal(getRecenteredVirtualIndex(7, 10, 4), null);
  assert.equal(getRecenteredVirtualIndex(1, 2, 0), null);
});

test('design validation, image sizing, and immutable gallery mutations work accurately', () => {
  assert.equal(
    validateDesignFileMeta({ type: 'image/webp', size: 1024 * 300 }),
    null
  );
  assert.equal(
    validateDesignFileMeta({ type: 'image/png', size: 1024 * 500 }),
    null
  );
  assert.ok(validateDesignFileMeta({ type: 'text/plain', size: 100 }));
  assert.ok(validateDesignFileMeta({ type: 'image/jpeg', size: 0 }));
  assert.ok(
    validateDesignFileMeta({ type: 'image/jpeg', size: 20 * 1024 * 1024 })
  );

  const invalidForm = validateDesignFormInput({
    title: ' ',
    description: 'ok',
    categoryLabel: 'Event Flyer',
    hasImage: false,
  });
  assert.equal(invalidForm.isValid, false);
  assert.ok(invalidForm.errors.image);
  assert.ok(invalidForm.errors.title);
  assert.ok(invalidForm.errors.description);

  const validForm = validateDesignFormInput({
    title: 'GDG Zaria Summit Flyer',
    description: 'Minimalist typographic poster for developer community event.',
    categoryLabel: 'Event Flyer',
    hasImage: true,
  });
  assert.equal(validForm.isValid, true);
  assert.deepEqual(validForm.errors, {});

  assert.deepEqual(computeTargetDimensions(800, 1000, 1600), {
    width: 800,
    height: 1000,
    wasResized: false,
  });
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

test('filterJournalEntries and getJournalEntryBySlug work as expected', () => {
  const all = filterJournalEntries(JOURNAL_ENTRIES, 'all');
  assert.equal(all.length, 3);

  const edu = filterJournalEntries(JOURNAL_ENTRIES, 'education');
  assert.equal(edu.length, 1);

  const article = getJournalEntryBySlug(
    JOURNAL_ENTRIES,
    'building-syllabix-for-nigerian-teachers'
  );
  assert.ok(article);
  assert.ok(article?.externalUrl?.includes('dev.to/bukarr'));
});

test('validateContactForm rejects empty inputs and accepts valid submissions', () => {
  const invalid = validateContactForm({
    name: '',
    email: 'invalid',
    topic: '',
    message: 'short',
  });
  assert.equal(invalid.isValid, false);
  assert.ok(invalid.errors.name);
  assert.ok(invalid.errors.email);
  assert.ok(invalid.errors.topic);
  assert.ok(invalid.errors.message);

  const valid = validateContactForm({
    name: 'Ibrahim Musa',
    email: 'ibrahim@example.org',
    topic: 'Full-Stack Web Engineering',
    message: 'Looking to collaborate on an educational web platform.',
  });
  assert.equal(valid.isValid, true);
  assert.deepEqual(valid.errors, {});
});

test('buildWhatsAppMessageUrl targets +2348027957871 with encoded inquiry fields', () => {
  const url = buildWhatsAppMessageUrl(PROFILE.whatsappNumber, {
    name: 'Amina Yusuf',
    email: 'amina@example.com',
    topic: 'Tech Literacy Workshop / Education',
    message: 'We would like to invite you to facilitate a digital literacy session.',
  });
  assert.ok(url.startsWith('https://wa.me/2348027957871?text='));
  const decoded = decodeURIComponent(url.split('?text=')[1]);
  assert.ok(decoded.includes('Name: Amina Yusuf'));
  assert.ok(decoded.includes('Email: amina@example.com'));
  assert.ok(decoded.includes('Focus: Tech Literacy Workshop / Education'));
  assert.ok(decoded.includes('facilitate a digital literacy session'));
});

test('EXPERIENCE_TIMELINE is ordered chronologically and includes current & teaching practice Ibrahim Bello roles plus Logos Circle Zaria', () => {
  assert.equal(EXPERIENCE_TIMELINE[0].id, 'ibrahim-bello-teacher');
  assert.equal(EXPERIENCE_TIMELINE[0].period, 'Dec 2026 – Present');
  assert.equal(EXPERIENCE_TIMELINE[1].id, 'ibrahim-bello-tp');
  assert.equal(EXPERIENCE_TIMELINE[1].period, 'Sept – Dec 2026');
  assert.deepEqual(
    EXPERIENCE_TIMELINE.map((e) => e.id),
    [
      'ibrahim-bello-teacher',
      'ibrahim-bello-tp',
      'nacos-exco',
      'fue-class-rep',
      'almanhaj-academy',
      'ncat-siwes',
      'stem-tech-literacy',
    ]
  );
  assert.ok(ABOUT_JOURNEY.affiliations.includes('Logos Circle Zaria'));
});

test('CERTIFICATIONS_AND_RECOGNITION reflects verified updates cleanly', () => {
  const ids = CERTIFICATIONS_AND_RECOGNITION.map((c) => c.id);
  const titles = CERTIFICATIONS_AND_RECOGNITION.map((c) => c.title);

  assert.equal(ids.includes('hod-recommendation'), false);
  assert.equal(titles.includes('Letter of Recommendation'), false);
  assert.ok(ids.includes('huawei-hcia-cloud'));
  assert.ok(ids.includes('gdg-build-with-gemma'));
  assert.ok(titles.includes('Certificate of Participation — Build with Gemma AI Hackathon'));
  assert.ok(ids.includes('plogging-nigeria-build-to-lead'));
  assert.ok(ids.includes('ibrahim-bello-tp-cert'));
});

test('generateBukarrCvPdfBytes produces a valid multi-section PDF 1.4 document', () => {
  const bytes = generateBukarrCvPdfBytes();
  const text = new TextDecoder().decode(bytes);
  assert.ok(text.startsWith('%PDF-1.4\n'));
  assert.ok(text.includes('%%EOF'));
  assert.ok(text.includes('Abubakar Sadiq Tajudeen \\(BUKARR\\)'));
  assert.ok(text.includes('Digital Technology Teacher'));
  assert.ok(text.includes('Logos Circle Zaria'));
  assert.ok(text.includes('Huawei HCIA - Cloud Computing'));
  assert.ok(text.includes('Build with Gemma AI Hackathon'));
  assert.ok(text.includes('Build to Lead'));
  assert.ok(text.includes('NCE Teaching Practice'));
  assert.equal(text.includes('Letter of Recommendation'), false);
  assert.ok(text.includes('Syllabix'));
});

test('theme helpers resolve stored preference, toggle mode, and match meta colors', () => {
  assert.equal(resolveInitialTheme(null), 'dark');
  assert.equal(resolveInitialTheme(undefined), 'dark');
  assert.equal(resolveInitialTheme('invalid'), 'dark');
  assert.equal(resolveInitialTheme('light'), 'light');
  assert.equal(resolveInitialTheme('dark'), 'dark');

  assert.equal(getNextTheme('dark'), 'light');
  assert.equal(getNextTheme('light'), 'dark');

  assert.equal(getThemeMetaColor('dark'), '#0B111A');
  assert.equal(getThemeMetaColor('light'), '#F4F2EC');
});
