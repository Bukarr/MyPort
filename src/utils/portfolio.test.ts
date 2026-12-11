import test from 'node:test';
import assert from 'node:assert/strict';
import {
  GRAPHIC_DESIGN_GALLERY,
  JOURNAL_ENTRIES,
  SELECTED_PROJECTS,
} from '../data/portfolioData';
import {
  countDesignPieces,
  filterDesignPieces,
  filterJournalEntries,
  getAdjacentProjectSlugs,
  getJournalEntryBySlug,
  getProjectBySlug,
  getRecenteredVirtualIndex,
  hasUniqueDesignAssets,
  stepCarouselVirtualIndex,
  validateContactForm,
  wrapCarouselIndex,
} from './portfolio';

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

test('GRAPHIC_DESIGN_GALLERY contains exactly 10 items with 10 independent image sources', () => {
  assert.equal(GRAPHIC_DESIGN_GALLERY.length, 10);
  assert.equal(hasUniqueDesignAssets(GRAPHIC_DESIGN_GALLERY), true);

  const counts = countDesignPieces(GRAPHIC_DESIGN_GALLERY);
  assert.equal(counts.all, 10);
  assert.equal(counts.flyers, 5);
  assert.equal(counts.identity, 2);
  assert.equal(counts.editorial, 3);

  const flyers = filterDesignPieces(GRAPHIC_DESIGN_GALLERY, 'flyers');
  assert.equal(flyers.length, 5);
  assert.ok(flyers.every((piece) => piece.category === 'flyers'));
});

test('carousel indexing helpers wrap and recenter seamlessly across 10 items', () => {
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
