import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  ArrowUpRight,
  Bold,
  BookOpen,
  Check,
  Code,
  Copy,
  Heading2,
  Italic,
  Link2,
  List,
  Loader2,
  Pencil,
  Plus,
  Quote,
  Trash2,
  X,
} from 'lucide-react';
import { useRef, useState, type FormEvent } from 'react';
import {
  JOURNAL_TOPIC_OPTIONS,
  type JournalEntry,
  type JournalTopic,
} from '../../data/portfolioData';
import { copyTextToClipboard } from '../../utils/clipboard';
import {
  createAdminJournalEntry,
  deleteAdminJournalEntry,
  reorderAdminJournalEntries,
  updateAdminJournalEntry,
} from '../../utils/cmsStorage';
import {
  buildJournalShareUrl,
  mergeItemOnUpdate,
  parseParagraphs,
  removeItemById,
  reorderListItems,
  validateJournalFormInput,
  type JournalFormErrors,
} from '../../utils/cmsValidation';
import { RichArticleBody } from '../RichArticleBody';

interface AdminJournalTabProps {
  items: JournalEntry[];
  onItemsChange: (next: JournalEntry[]) => void;
  onNotify: (notice: { type: 'success' | 'error'; message: string }) => void;
  onOpenArticle?: (entry: JournalEntry) => void;
}

type ViewMode = 'list' | 'create' | 'edit';

function getCurrentMonthLabel(): string {
  const now = new Date();
  return now.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
}

export function AdminJournalTab({
  items,
  onItemsChange,
  onNotify,
  onOpenArticle,
}: AdminJournalTabProps) {
  const [mode, setMode] = useState<ViewMode>('list');
  const [editingEntry, setEditingEntry] = useState<JournalEntry | null>(null);

  const [title, setTitle] = useState('');
  const [topic, setTopic] = useState<Exclude<JournalTopic, 'all'>>('software');
  const [publishedLabel, setPublishedLabel] = useState(getCurrentMonthLabel());
  const [summary, setSummary] = useState('');
  const [content, setContent] = useState('');
  const [externalUrl, setExternalUrl] = useState('');
  const [externalLabel, setExternalLabel] = useState('');
  const [published, setPublished] = useState(true);

  const [formErrors, setFormErrors] = useState<JournalFormErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const [lastPublishedEntry, setLastPublishedEntry] =
    useState<JournalEntry | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const contentRef = useRef<HTMLTextAreaElement | null>(null);

  const applyFormat = (
    kind: 'h2' | 'bold' | 'italic' | 'code' | 'list' | 'quote'
  ) => {
    const el = contentRef.current;
    const start = el ? el.selectionStart : content.length;
    const end = el ? el.selectionEnd : content.length;
    const selected = content.slice(start, end);

    let insertion = '';
    let cursorOffset = 0;

    switch (kind) {
      case 'h2': {
        const prefix = start > 0 && content[start - 1] !== '\n' ? '\n\n' : '';
        insertion = `${prefix}## ${selected || 'Section Heading'}`;
        cursorOffset = insertion.length;
        break;
      }
      case 'bold':
        insertion = `**${selected || 'bold text'}**`;
        cursorOffset = insertion.length;
        break;
      case 'italic':
        insertion = `*${selected || 'italic text'}*`;
        cursorOffset = insertion.length;
        break;
      case 'code':
        insertion = `\`${selected || 'code'}\``;
        cursorOffset = insertion.length;
        break;
      case 'list': {
        const prefix = start > 0 && content[start - 1] !== '\n' ? '\n\n' : '';
        const body = selected
          ? selected
              .split('\n')
              .map((line) => (line.trim() ? `- ${line.trim()}` : ''))
              .filter(Boolean)
              .join('\n')
          : '- First point\n- Second point';
        insertion = `${prefix}${body}`;
        cursorOffset = insertion.length;
        break;
      }
      case 'quote': {
        const prefix = start > 0 && content[start - 1] !== '\n' ? '\n\n' : '';
        insertion = `${prefix}> ${selected || 'Quoted takeaway'}`;
        cursorOffset = insertion.length;
        break;
      }
    }

    const nextContent = content.slice(0, start) + insertion + content.slice(end);
    setContent(nextContent);
    setFormErrors((prev) => ({ ...prev, content: undefined }));
    if (el) {
      window.requestAnimationFrame(() => {
        el.focus();
        el.setSelectionRange(start + cursorOffset, start + cursorOffset);
      });
    }
  };

  const resetForm = (entry: JournalEntry | null) => {
    if (entry) {
      setTitle(entry.title);
      setTopic(entry.topic);
      setPublishedLabel(entry.publishedLabel);
      setSummary(entry.summary);
      setContent(entry.paragraphs.join('\n\n'));
      setExternalUrl(entry.externalUrl || '');
      setExternalLabel(entry.externalLabel || '');
      setPublished(entry.published !== false);
    } else {
      setTitle('');
      setTopic('software');
      setPublishedLabel(getCurrentMonthLabel());
      setSummary('');
      setContent('');
      setExternalUrl('');
      setExternalLabel('');
      setPublished(true);
    }
    setFormErrors({});
    setSubmitError(null);
  };

  const openCreate = () => {
    setMode('create');
    setEditingEntry(null);
    resetForm(null);
  };

  const openEdit = (entry: JournalEntry) => {
    setMode('edit');
    setEditingEntry(entry);
    resetForm(entry);
  };

  const handleCancelForm = () => {
    setMode('list');
    setEditingEntry(null);
    resetForm(null);
  };

  const handleCopyShareLink = async (entry: JournalEntry, key: string) => {
    const shareUrl = buildJournalShareUrl(entry);
    const copied = await copyTextToClipboard(shareUrl);
    if (copied) {
      setCopiedId(key);
      window.setTimeout(() => {
        setCopiedId((current) => (current === key ? null : current));
      }, 2400);
      onNotify({
        type: 'success',
        message: `Share link copied for "${entry.title}".`,
      });
    } else {
      onNotify({
        type: 'error',
        message: 'Could not copy automatically. Select and copy the link manually.',
      });
    }
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSaving) return;

    const validation = validateJournalFormInput({
      title,
      topic,
      publishedLabel,
      summary,
      content,
      externalUrl,
      externalLabel,
    });

    if (!validation.isValid) {
      setFormErrors(validation.errors);
      return;
    }

    setFormErrors({});
    setSubmitError(null);
    setIsSaving(true);

    const payload = {
      title: title.trim(),
      topic,
      publishedLabel: publishedLabel.trim(),
      summary: summary.trim(),
      content: content.trim(),
      externalUrl: externalUrl.trim() || undefined,
      externalLabel: externalLabel.trim() || undefined,
      published,
    };

    try {
      if (mode === 'create') {
        const created = await createAdminJournalEntry(payload);
        onItemsChange([created, ...items]);
        if (created.published !== false) {
          setLastPublishedEntry(created);
        } else {
          setLastPublishedEntry(null);
        }
        onNotify({
          type: 'success',
          message:
            created.published === false
              ? `Saved "${created.title}" as a draft. It is hidden from the public Journal until published.`
              : `Published journal article "${created.title}". Copy its share link below to distribute it.`,
        });
        handleCancelForm();
      } else if (mode === 'edit' && editingEntry) {
        const updated = await updateAdminJournalEntry(editingEntry.id, payload);
        onItemsChange(mergeItemOnUpdate(items, updated));
        if (updated.published !== false) {
          setLastPublishedEntry(updated);
        } else if (lastPublishedEntry?.id === updated.id) {
          setLastPublishedEntry(null);
        }
        onNotify({
          type: 'success',
          message:
            updated.published === false
              ? `Saved "${updated.title}" as a draft.`
              : `Updated journal article "${updated.title}". Its share link reflects the latest edits.`,
        });
        handleCancelForm();
      }
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Unable to save journal article.';
      setSubmitError(msg);
      onNotify({ type: 'error', message: msg });
    } finally {
      setIsSaving(false);
    }
  };

  const handleConfirmDelete = async (entry: JournalEntry) => {
    setDeletingId(entry.id);
    try {
      await deleteAdminJournalEntry(entry.id);
      onItemsChange(removeItemById(items, entry.id));
      if (lastPublishedEntry?.id === entry.id) {
        setLastPublishedEntry(null);
      }
      setConfirmDeleteId(null);
      onNotify({
        type: 'success',
        message: `Deleted journal article "${entry.title}".`,
      });
    } catch (err) {
      onNotify({
        type: 'error',
        message:
          err instanceof Error ? err.message : 'Failed to delete article.',
      });
    } finally {
      setDeletingId(null);
    }
  };

  const handleMove = async (index: number, direction: -1 | 1) => {
    const reordered = reorderListItems(items, index, direction);
    if (reordered === items) return;
    onItemsChange(reordered);
    try {
      const saved = await reorderAdminJournalEntries(
        reordered.map((item) => item.id)
      );
      onItemsChange(saved);
      onNotify({ type: 'success', message: 'Journal order updated.' });
    } catch (err) {
      onItemsChange(items);
      onNotify({
        type: 'error',
        message:
          err instanceof Error ? err.message : 'Unable to reorder articles.',
      });
    }
  };

  const selectedTopicLabel =
    JOURNAL_TOPIC_OPTIONS.find((opt) => opt.id === topic)?.label ??
    'Software Engineering';
  const previewParagraphs = parseParagraphs(content);

  if (mode !== 'list') {
    return (
      <div className="rounded-xl border border-hairline bg-surface p-6 md:p-8">
        <div className="flex items-center justify-between gap-4 border-b border-hairline pb-5">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={handleCancelForm}
              disabled={isSaving}
              aria-label="Back to journal list"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-hairline bg-elevated text-ink-secondary transition-colors hover:border-accent hover:text-ink cursor-pointer"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            </button>
            <div>
              <p className="font-mono text-[11px] text-accent">Journal CMS</p>
              <h2 className="font-display text-lg font-semibold text-ink">
                {mode === 'create'
                  ? 'Write Journal Article'
                  : `Edit: ${editingEntry?.title}`}
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={handleCancelForm}
            disabled={isSaving}
            aria-label="Cancel journal form"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-hairline bg-elevated text-ink-secondary transition-colors hover:border-accent hover:text-ink cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <form
          onSubmit={handleSubmit}
          noValidate
          className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-12"
        >
          <div className="space-y-5 lg:col-span-7">
            {submitError && (
              <div
                role="alert"
                className="rounded-lg border border-danger/50 bg-danger/10 px-4 py-3 text-xs text-ink"
              >
                {submitError}
              </div>
            )}

            <div>
              <label
                htmlFor="admin-journal-title"
                className="block font-mono text-xs text-ink-secondary"
              >
                Article Title
              </label>
              <input
                id="admin-journal-title"
                data-testid="admin-journal-title"
                type="text"
                maxLength={160}
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value);
                  setFormErrors((prev) => ({ ...prev, title: undefined }));
                }}
                placeholder="e.g. Getting Started with Python for AI & Machine Learning"
                className="mt-2 w-full rounded-lg border border-hairline bg-canvas px-4 py-2.5 text-sm text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none"
              />
              {formErrors.title && (
                <p role="alert" className="mt-1.5 text-xs text-danger">
                  {formErrors.title}
                </p>
              )}
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="admin-journal-topic"
                  className="block font-mono text-xs text-ink-secondary"
                >
                  Topic Category
                </label>
                <select
                  id="admin-journal-topic"
                  data-testid="admin-journal-topic"
                  value={topic}
                  onChange={(e) =>
                    setTopic(e.target.value as Exclude<JournalTopic, 'all'>)
                  }
                  className="mt-2 w-full rounded-lg border border-hairline bg-canvas px-4 py-2.5 text-sm text-ink focus:border-accent focus:outline-none"
                >
                  {JOURNAL_TOPIC_OPTIONS.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.label}
                    </option>
                  ))}
                </select>
                {formErrors.topic && (
                  <p role="alert" className="mt-1.5 text-xs text-danger">
                    {formErrors.topic}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="admin-journal-published"
                  className="block font-mono text-xs text-ink-secondary"
                >
                  Publish Date / Label
                </label>
                <input
                  id="admin-journal-published"
                  data-testid="admin-journal-published"
                  type="text"
                  maxLength={48}
                  value={publishedLabel}
                  onChange={(e) => {
                    setPublishedLabel(e.target.value);
                    setFormErrors((prev) => ({
                      ...prev,
                      publishedLabel: undefined,
                    }));
                  }}
                  placeholder="e.g. Dec 2026"
                  className="mt-2 w-full rounded-lg border border-hairline bg-canvas px-4 py-2.5 text-sm text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none"
                />
                {formErrors.publishedLabel && (
                  <p role="alert" className="mt-1.5 text-xs text-danger">
                    {formErrors.publishedLabel}
                  </p>
                )}
              </div>
            </div>

            <div>
              <label
                htmlFor="admin-journal-summary"
                className="block font-mono text-xs text-ink-secondary"
              >
                Summary / Excerpt
              </label>
              <textarea
                id="admin-journal-summary"
                data-testid="admin-journal-summary"
                rows={3}
                maxLength={400}
                value={summary}
                onChange={(e) => {
                  setSummary(e.target.value);
                  setFormErrors((prev) => ({ ...prev, summary: undefined }));
                }}
                placeholder="Write a concise 1–2 sentence overview displayed on the portfolio card..."
                className="mt-2 w-full rounded-lg border border-hairline bg-canvas px-4 py-2.5 text-sm leading-relaxed text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none"
              />
              {formErrors.summary && (
                <p role="alert" className="mt-1.5 text-xs text-danger">
                  {formErrors.summary}
                </p>
              )}
            </div>

            <div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label
                  htmlFor="admin-journal-content"
                  className="block font-mono text-xs text-ink-secondary"
                >
                  Full Article Body (Supports Rich Formatting)
                </label>
                <span className="font-mono text-[11px] text-ink-muted">
                  Separate blocks with a blank line
                </span>
              </div>

              <div
                role="toolbar"
                aria-label="Article formatting tools"
                className="mt-2 flex flex-wrap items-center gap-1.5 rounded-t-lg border border-b-0 border-hairline bg-elevated px-2.5 py-2"
              >
                {[
                  { id: 'h2' as const, label: 'Heading', Icon: Heading2 },
                  { id: 'bold' as const, label: 'Bold', Icon: Bold },
                  { id: 'italic' as const, label: 'Italic', Icon: Italic },
                  { id: 'code' as const, label: 'Code', Icon: Code },
                  { id: 'list' as const, label: 'List', Icon: List },
                  { id: 'quote' as const, label: 'Quote', Icon: Quote },
                ].map(({ id, label, Icon }) => (
                  <button
                    key={id}
                    type="button"
                    data-testid={`journal-format-${id}`}
                    onClick={() => applyFormat(id)}
                    title={label}
                    className="inline-flex h-8 items-center gap-1 rounded-md border border-hairline bg-surface px-2.5 text-[11px] font-medium text-ink transition-colors hover:border-accent hover:text-accent cursor-pointer"
                  >
                    <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{label}</span>
                  </button>
                ))}
              </div>

              <textarea
                ref={contentRef}
                id="admin-journal-content"
                data-testid="admin-journal-content"
                rows={9}
                value={content}
                onChange={(e) => {
                  setContent(e.target.value);
                  setFormErrors((prev) => ({ ...prev, content: undefined }));
                }}
                placeholder={
                  '## Opening Heading\n\nWrite with **bold**, *italic*, `code`, or [links](https://example.com).\n\n- Bullet one\n- Bullet two'
                }
                className="w-full rounded-b-lg border border-hairline bg-canvas px-4 py-3 text-sm leading-relaxed text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none"
              />
              {formErrors.content && (
                <p role="alert" className="mt-1.5 text-xs text-danger">
                  {formErrors.content}
                </p>
              )}
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="admin-journal-external-url"
                  className="block font-mono text-xs text-ink-secondary"
                >
                  External Link URL (Optional)
                </label>
                <input
                  id="admin-journal-external-url"
                  data-testid="admin-journal-external-url"
                  type="url"
                  value={externalUrl}
                  onChange={(e) => {
                    setExternalUrl(e.target.value);
                    setFormErrors((prev) => ({
                      ...prev,
                      externalUrl: undefined,
                    }));
                  }}
                  placeholder="https://dev.to/bukarr/..."
                  className="mt-2 w-full rounded-lg border border-hairline bg-canvas px-4 py-2.5 text-sm text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none"
                />
                {formErrors.externalUrl && (
                  <p role="alert" className="mt-1.5 text-xs text-danger">
                    {formErrors.externalUrl}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="admin-journal-external-label"
                  className="block font-mono text-xs text-ink-secondary"
                >
                  External Link Label (Optional)
                </label>
                <input
                  id="admin-journal-external-label"
                  data-testid="admin-journal-external-label"
                  type="text"
                  maxLength={80}
                  value={externalLabel}
                  onChange={(e) => {
                    setExternalLabel(e.target.value);
                    setFormErrors((prev) => ({
                      ...prev,
                      externalLabel: undefined,
                    }));
                  }}
                  placeholder="e.g. Read on DEV Community"
                  className="mt-2 w-full rounded-lg border border-hairline bg-canvas px-4 py-2.5 text-sm text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none"
                />
                {formErrors.externalLabel && (
                  <p role="alert" className="mt-1.5 text-xs text-danger">
                    {formErrors.externalLabel}
                  </p>
                )}
              </div>
            </div>

            <label
              htmlFor="admin-journal-published-toggle"
              className="flex cursor-pointer items-center justify-between gap-4 rounded-xl border border-hairline bg-canvas px-4 py-3 transition-colors hover:border-accent/60"
            >
              <div>
                <p className="text-xs font-medium text-ink">
                  {published
                    ? 'Published (visible on public site)'
                    : 'Save as Draft (hidden from visitors)'}
                </p>
                <p className="mt-0.5 text-[11px] text-ink-muted">
                  {published
                    ? 'Uncheck while writing so the article stays private until ready.'
                    : 'Drafts remain only inside your admin panel.'}
                </p>
              </div>
              <input
                id="admin-journal-published-toggle"
                data-testid="admin-journal-published-toggle"
                type="checkbox"
                checked={published}
                onChange={(e) => setPublished(e.target.checked)}
                className="h-4 w-4 shrink-0 accent-[#C6A15B]"
              />
            </label>

            <div className="flex flex-wrap items-center justify-end gap-3 border-t border-hairline pt-4">
              <button
                type="button"
                disabled={isSaving}
                onClick={handleCancelForm}
                className="inline-flex min-h-[40px] items-center rounded-lg border border-hairline bg-elevated px-4 py-2 text-xs font-medium text-ink-secondary transition-colors hover:border-accent hover:text-ink cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                data-testid="admin-journal-submit"
                disabled={isSaving}
                className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-ink px-5 py-2 text-xs font-medium text-canvas transition-colors hover:bg-accent hover:text-accent-ink cursor-pointer disabled:opacity-60"
              >
                {isSaving ? (
                  <>
                    <Loader2
                      className="h-3.5 w-3.5 animate-spin"
                      aria-hidden="true"
                    />
                    <span>{published ? 'Publishing...' : 'Saving draft...'}</span>
                  </>
                ) : mode === 'edit' ? (
                  <span>{published ? 'Save Changes' : 'Save Draft'}</span>
                ) : (
                  <span>
                    {published ? 'Publish & Generate Link' : 'Save as Draft'}
                  </span>
                )}
              </button>
            </div>
          </div>

          <div className="space-y-5 lg:col-span-5">
            <div>
              <p className="font-mono text-xs text-ink-secondary">
                Live Article Card Preview
              </p>
              <article className="mt-2 rounded-xl border border-accent/75 bg-canvas p-6">
                <div className="flex flex-wrap items-center gap-2 border-b border-hairline pb-3.5 font-mono text-xs text-ink-muted">
                  <span className="text-accent">{selectedTopicLabel}</span>
                  <span aria-hidden="true">·</span>
                  <span>{publishedLabel.trim() || 'Date'}</span>
                </div>
                <h3 className="mt-4 font-display text-lg font-semibold leading-snug tracking-[-0.015em] text-ink">
                  {title.trim() || 'Untitled Journal Article'}
                </h3>
                <p className="mt-2.5 text-sm leading-[1.7] text-ink-secondary">
                  {summary.trim() ||
                    'Your short article excerpt appears here on the public Journal section.'}
                </p>
                {previewParagraphs.length > 0 && (
                  <div
                    data-testid="journal-live-rich-preview"
                    className="mt-4 max-h-64 overflow-y-auto border-t border-hairline pt-4"
                  >
                    <p className="mb-2 font-mono text-[10px] uppercase tracking-wide text-accent">
                      Formatted Body Preview
                    </p>
                    <RichArticleBody
                      paragraphs={previewParagraphs}
                      keyPrefix="journal-preview"
                      compact
                    />
                  </div>
                )}
              </article>
            </div>

            <div className="rounded-xl border border-hairline bg-canvas p-5">
              <div className="flex items-center gap-2 font-mono text-xs text-accent">
                <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Cross-Device Shareable Links</span>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-ink-secondary">
                Publishing generates a self-contained link containing the full
                article text so anyone on any phone or browser can open and read
                it without needing a backend database.
              </p>
            </div>
          </div>
        </form>
      </div>
    );
  }

  const lastShareUrl = lastPublishedEntry
    ? buildJournalShareUrl(lastPublishedEntry)
    : '';

  return (
    <div className="rounded-xl border border-hairline bg-surface p-6 md:p-8">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-hairline pb-5">
        <div>
          <p className="font-mono text-xs text-accent">Journal &amp; Notes</p>
          <h2 className="mt-1 font-display text-xl font-semibold text-ink">
            Journal Articles ({items.length})
            {items.some((item) => item.published === false) && (
              <span className="ml-2 font-mono text-xs font-normal text-ink-muted">
                · {items.filter((item) => item.published === false).length} Draft
              </span>
            )}
          </h2>
        </div>

        <button
          type="button"
          data-testid="admin-add-journal-button"
          onClick={openCreate}
          className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-ink px-4 py-2 text-xs font-medium text-canvas transition-colors hover:bg-accent hover:text-accent-ink cursor-pointer"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Write Article</span>
        </button>
      </div>

      {lastPublishedEntry && (
        <div
          data-testid="admin-journal-share-banner"
          className="mt-6 rounded-xl border border-accent/70 bg-canvas p-5"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="font-mono text-[11px] text-accent">
                Shareable Link Ready
              </p>
              <h3 className="mt-1 font-display text-sm font-semibold text-ink">
                {lastPublishedEntry.title}
              </h3>
              <p className="mt-1 text-xs text-ink-secondary">
                Copy and share this URL so readers on any device can view the
                full article.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setLastPublishedEntry(null)}
              aria-label="Dismiss share link banner"
              className="inline-flex h-8 w-8 items-center justify-center rounded-md text-ink-muted hover:text-ink cursor-pointer"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>

          <div className="mt-4 flex flex-col gap-2.5 sm:flex-row sm:items-center">
            <input
              type="text"
              readOnly
              value={lastShareUrl}
              aria-label="Generated shareable article link"
              data-testid="admin-journal-share-url-input"
              onFocus={(e) => e.currentTarget.select()}
              className="w-full flex-1 rounded-lg border border-hairline bg-surface px-3 py-2 font-mono text-[11px] text-ink focus:border-accent focus:outline-none"
            />
            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                data-testid="admin-journal-banner-copy-button"
                onClick={() =>
                  void handleCopyShareLink(
                    lastPublishedEntry,
                    `banner-${lastPublishedEntry.id}`
                  )
                }
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-ink px-4 py-2 text-xs font-medium text-canvas transition-colors hover:bg-accent hover:text-accent-ink cursor-pointer"
              >
                {copiedId === `banner-${lastPublishedEntry.id}` ? (
                  <>
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Copied!</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Copy Link</span>
                  </>
                )}
              </button>
              {onOpenArticle && (
                <button
                  type="button"
                  onClick={() => onOpenArticle(lastPublishedEntry)}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-hairline bg-surface px-3.5 py-2 text-xs font-medium text-ink transition-colors hover:border-accent hover:text-accent cursor-pointer"
                >
                  <span>Open</span>
                  <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {items.length === 0 ? (
        <div
          data-testid="admin-journal-empty"
          className="mt-6 flex flex-col items-center justify-center rounded-xl border border-dashed border-hairline bg-canvas px-6 py-14 text-center"
        >
          <BookOpen className="h-7 w-7 text-accent" aria-hidden="true" />
          <h3 className="mt-4 font-display text-base font-semibold text-ink">
            No journal articles published yet
          </h3>
          <p className="mt-2 max-w-md text-xs leading-relaxed text-ink-secondary">
            Publish notes on software engineering, tech education, AI &amp; ML,
            or cloud engineering. Every published article generates a shareable
            link you can copy and send to readers.
          </p>
          <button
            type="button"
            onClick={openCreate}
            className="mt-5 inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-ink px-4 py-2 text-xs font-medium text-canvas transition-colors hover:bg-accent hover:text-accent-ink cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Write First Article</span>
          </button>
        </div>
      ) : (
        <ul className="mt-6 space-y-3" data-testid="admin-journal-list">
          {items.map((entry, idx) => {
            const isConfirming = confirmDeleteId === entry.id;
            const isDeleting = deletingId === entry.id;
            const isCopied = copiedId === entry.id;

            return (
              <li
                key={entry.id}
                className="flex flex-col justify-between gap-4 rounded-xl border border-hairline bg-canvas p-4 lg:flex-row lg:items-center"
              >
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-x-1 font-mono text-[11px] text-accent">
                    <span>{entry.topicLabel}</span>
                    <span className="text-ink-muted">
                      · {entry.publishedLabel} · /journal/{entry.slug}
                    </span>
                    {entry.published === false && (
                      <span
                        data-testid={`admin-draft-badge-journal-${entry.id}`}
                        className="ml-1 inline-flex items-center rounded border border-hairline bg-elevated px-1.5 py-0.5 font-mono text-[10px] text-ink-secondary"
                      >
                        Draft
                      </span>
                    )}
                  </p>
                  <h3 className="mt-1 truncate font-display text-sm font-semibold text-ink">
                    {entry.title}
                  </h3>
                  <p className="mt-0.5 line-clamp-2 text-xs text-ink-secondary">
                    {entry.summary}
                  </p>
                </div>

                <div className="flex shrink-0 flex-wrap items-center gap-2">
                  {isConfirming ? (
                    <>
                      <button
                        type="button"
                        disabled={isDeleting}
                        data-testid={`admin-confirm-delete-journal-${entry.id}`}
                        onClick={() => void handleConfirmDelete(entry)}
                        className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-danger/60 bg-danger/15 px-3 text-xs font-medium text-ink transition-colors hover:bg-danger/25 cursor-pointer disabled:opacity-50"
                      >
                        {isDeleting ? (
                          <Loader2
                            className="h-3.5 w-3.5 animate-spin"
                            aria-hidden="true"
                          />
                        ) : (
                          <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                        <span>Confirm Delete</span>
                      </button>
                      <button
                        type="button"
                        disabled={isDeleting}
                        onClick={() => setConfirmDeleteId(null)}
                        className="inline-flex h-9 items-center rounded-lg border border-hairline bg-surface px-3 text-xs font-medium text-ink-secondary transition-colors hover:border-accent hover:text-ink cursor-pointer"
                      >
                        Cancel
                      </button>
                    </>
                  ) : (
                    <>
                      {items.length > 1 && (
                        <>
                          <button
                            type="button"
                            disabled={idx === 0}
                            data-testid={`admin-move-up-journal-${entry.id}`}
                            aria-label={`Move ${entry.title} up`}
                            onClick={() => void handleMove(idx, -1)}
                            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-hairline bg-surface text-ink transition-colors hover:border-accent cursor-pointer disabled:opacity-40"
                          >
                            <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === items.length - 1}
                            data-testid={`admin-move-down-journal-${entry.id}`}
                            aria-label={`Move ${entry.title} down`}
                            onClick={() => void handleMove(idx, 1)}
                            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-hairline bg-surface text-ink transition-colors hover:border-accent cursor-pointer disabled:opacity-40"
                          >
                            <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </>
                      )}
                      <button
                        type="button"
                        data-testid={`admin-copy-journal-${entry.id}`}
                        aria-label={`Copy share link for ${entry.title}`}
                        onClick={() => void handleCopyShareLink(entry, entry.id)}
                        className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-hairline bg-surface px-3 text-xs font-medium text-accent transition-colors hover:border-accent cursor-pointer"
                      >
                        {isCopied ? (
                          <>
                            <Check className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Copied!</span>
                          </>
                        ) : (
                          <>
                            <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Copy Link</span>
                          </>
                        )}
                      </button>
                      {onOpenArticle && (
                        <button
                          type="button"
                          aria-label={`Open ${entry.title}`}
                          onClick={() => onOpenArticle(entry)}
                          className="inline-flex h-9 items-center gap-1 rounded-lg border border-hairline bg-surface px-3 text-xs font-medium text-ink transition-colors hover:border-accent hover:text-accent cursor-pointer"
                        >
                          <span>Open</span>
                          <ArrowUpRight
                            className="h-3.5 w-3.5"
                            aria-hidden="true"
                          />
                        </button>
                      )}
                      <button
                        type="button"
                        aria-label={`Edit ${entry.title}`}
                        onClick={() => openEdit(entry)}
                        className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-hairline bg-surface px-3 text-xs font-medium text-ink transition-colors hover:border-accent hover:text-accent cursor-pointer"
                      >
                        <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Edit</span>
                      </button>
                      <button
                        type="button"
                        aria-label={`Delete ${entry.title}`}
                        onClick={() => setConfirmDeleteId(entry.id)}
                        className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-hairline bg-surface px-3 text-xs font-medium text-ink-secondary transition-colors hover:border-danger/60 hover:text-ink cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Delete</span>
                      </button>
                    </>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
