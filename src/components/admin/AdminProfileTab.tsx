import {
  ArrowDown,
  ArrowUp,
  Briefcase,
  Check,
  Link2,
  Loader2,
  Plus,
  RotateCcw,
  Save,
  Sparkles,
  Trash2,
  UserRound,
} from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import type {
  DirectChannel,
  EditableProfileContent,
  EducationEntry,
  ExperienceEntry,
  GrowingInterest,
} from '../../data/portfolioData';
import {
  resetAdminProfileContent,
  saveAdminProfileContent,
} from '../../utils/cmsStorage';
import { isSafeContactHref, reorderListItems } from '../../utils/cmsValidation';

interface AdminProfileTabProps {
  current: EditableProfileContent;
  onChange: (next: EditableProfileContent) => void;
  onNotify: (notice: { type: 'success' | 'error'; message: string }) => void;
}

type ProfileSubTab = 'hero' | 'about' | 'experience' | 'contact';

function parseLines(raw: string): string[] {
  return raw
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);
}

function makeLocalId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random()
    .toString(36)
    .slice(2, 6)}`;
}

export function AdminProfileTab({
  current,
  onChange,
  onNotify,
}: AdminProfileTabProps) {
  const [subTab, setSubTab] = useState<ProfileSubTab>('hero');
  const [draft, setDraft] = useState<EditableProfileContent>(current);
  const [newStackItem, setNewStackItem] = useState('');
  const [aboutText, setAboutText] = useState(
    current.aboutParagraphs.join('\n\n')
  );
  const [affiliationsText, setAffiliationsText] = useState(
    current.affiliations.join('\n')
  );
  const [isSaving, setIsSaving] = useState(false);
  const [isResetting, setIsResetting] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    setDraft(current);
    setAboutText(current.aboutParagraphs.join('\n\n'));
    setAffiliationsText(current.affiliations.join('\n'));
  }, [current]);

  const handleSave = async (event: FormEvent) => {
    event.preventDefault();
    if (isSaving) return;

    if (!draft.headline.trim()) {
      setSubTab('hero');
      setErrorMsg('Hero headline cannot be empty.');
      return;
    }
    if (!draft.heroDescription.trim()) {
      setSubTab('hero');
      setErrorMsg('Hero bio description cannot be empty.');
      return;
    }
    if (!draft.email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(draft.email.trim())) {
      setSubTab('contact');
      setErrorMsg('Please enter a valid contact email address.');
      return;
    }
    const invalidChannel = draft.directChannels.find(
      (ch) => ch.label.trim() && !isSafeContactHref(ch.href)
    );
    if (invalidChannel) {
      setSubTab('contact');
      setErrorMsg(
        `Channel "${invalidChannel.label}" needs a valid https://, http://, mailto:, or tel: link.`
      );
      return;
    }

    setErrorMsg(null);
    setIsSaving(true);
    try {
      const cleanedAbout = aboutText
        .split(/\n{2,}/)
        .map((p) => p.trim())
        .filter(Boolean);
      const saved = await saveAdminProfileContent({
        availabilityEnabled: draft.availabilityEnabled,
        availabilityText:
          draft.availabilityText.trim() || 'Available for projects & workshops',
        location: draft.location.trim(),
        headline: draft.headline.trim(),
        heroDescription: draft.heroDescription.trim(),
        originQuote: draft.originQuote.trim(),
        aboutParagraphs: cleanedAbout,
        techStack: draft.techStack.map((t) => t.trim()).filter(Boolean),
        growingInterests: draft.growingInterests
          .filter((item) => item.title.trim())
          .map((item, idx) => ({
            ...item,
            index: String(idx + 1).padStart(2, '0'),
            framing: item.framing.trim() || 'Active Exploration',
            title: item.title.trim(),
            description: item.description.trim(),
            focusPoints: item.focusPoints.map((p) => p.trim()).filter(Boolean),
          })),
        education: draft.education.filter((edu) => edu.credential.trim()),
        affiliations: parseLines(affiliationsText),
        experience: draft.experience.filter((entry) => entry.role.trim()),
        email: draft.email.trim(),
        whatsappNumber: draft.whatsappNumber.replace(/[^\d]/g, ''),
        whatsappDisplay: draft.whatsappDisplay.trim(),
        directChannels: draft.directChannels.filter(
          (ch) => ch.label.trim() && isSafeContactHref(ch.href)
        ),
      });
      onChange(saved);
      onNotify({
        type: 'success',
        message: 'Profile, bio, experience, and contact settings saved.',
      });
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Unable to save profile content.';
      setErrorMsg(msg);
      onNotify({ type: 'error', message: msg });
    } finally {
      setIsSaving(false);
    }
  };

  const handleConfirmReset = async () => {
    setIsResetting(true);
    try {
      const restored = await resetAdminProfileContent();
      onChange(restored);
      setConfirmReset(false);
      setErrorMsg(null);
      onNotify({
        type: 'success',
        message: 'Profile, experience, and contact info reset to defaults.',
      });
    } catch (err) {
      onNotify({
        type: 'error',
        message:
          err instanceof Error ? err.message : 'Unable to reset profile info.',
      });
    } finally {
      setIsResetting(false);
    }
  };

  const addTechStackItem = () => {
    const clean = newStackItem.trim();
    if (!clean) return;
    if (draft.techStack.some((t) => t.toLowerCase() === clean.toLowerCase())) {
      setNewStackItem('');
      return;
    }
    setDraft((prev) => ({ ...prev, techStack: [...prev.techStack, clean] }));
    setNewStackItem('');
  };

  const updateExperience = (
    idx: number,
    patch: Partial<ExperienceEntry>
  ) => {
    setDraft((prev) => ({
      ...prev,
      experience: prev.experience.map((entry, i) =>
        i === idx ? { ...entry, ...patch } : entry
      ),
    }));
  };

  const addExperience = () => {
    const next: ExperienceEntry = {
      id: makeLocalId('exp'),
      period: '2026 – Present',
      category: 'Role',
      location: draft.location || 'Zaria, Nigeria',
      role: 'New Role Title',
      organization: 'Organization Name',
      description: '',
      highlights: [],
    };
    setDraft((prev) => ({ ...prev, experience: [next, ...prev.experience] }));
  };

  const updateInterest = (idx: number, patch: Partial<GrowingInterest>) => {
    setDraft((prev) => ({
      ...prev,
      growingInterests: prev.growingInterests.map((item, i) =>
        i === idx ? { ...item, ...patch } : item
      ),
    }));
  };

  const addInterest = () => {
    setDraft((prev) => ({
      ...prev,
      growingInterests: [
        ...prev.growingInterests,
        {
          index: String(prev.growingInterests.length + 1).padStart(2, '0'),
          framing: 'Active Exploration',
          title: 'New Interest',
          description: '',
          focusPoints: [],
        },
      ],
    }));
  };

  const updateEducation = (idx: number, patch: Partial<EducationEntry>) => {
    setDraft((prev) => ({
      ...prev,
      education: prev.education.map((item, i) =>
        i === idx ? { ...item, ...patch } : item
      ),
    }));
  };

  const updateChannel = (idx: number, patch: Partial<DirectChannel>) => {
    setDraft((prev) => ({
      ...prev,
      directChannels: prev.directChannels.map((item, i) =>
        i === idx ? { ...item, ...patch } : item
      ),
    }));
  };

  const addChannel = () => {
    setDraft((prev) => ({
      ...prev,
      directChannels: [
        ...prev.directChannels,
        { label: '', value: '', href: 'https://' },
      ],
    }));
  };

  const subTabs: Array<{
    id: ProfileSubTab;
    label: string;
    Icon: typeof UserRound;
  }> = [
    { id: 'hero', label: 'Hero & Availability', Icon: UserRound },
    { id: 'about', label: 'About, Stack & Interests', Icon: Sparkles },
    {
      id: 'experience',
      label: `Experience (${draft.experience.length})`,
      Icon: Briefcase,
    },
    { id: 'contact', label: 'Contact & Socials', Icon: Link2 },
  ];

  return (
    <form
      onSubmit={(e) => void handleSave(e)}
      noValidate
      className="rounded-xl border border-hairline bg-surface p-6 md:p-8"
      data-testid="admin-profile-tab"
    >
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-hairline pb-5">
        <div>
          <p className="font-mono text-xs text-accent">
            Profile, About &amp; Experience
          </p>
          <h2 className="mt-1 font-display text-xl font-semibold text-ink">
            Site Identity &amp; Career Record
          </h2>
          <p className="mt-1 text-xs text-ink-secondary">
            Edit your availability badge, Hero headline, bio, tech stack,
            growing interests, experience timeline, and contact channels.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {confirmReset ? (
            <>
              <button
                type="button"
                disabled={isResetting}
                onClick={() => void handleConfirmReset()}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-danger/60 bg-danger/15 px-3 text-xs font-medium text-ink transition-colors hover:bg-danger/25 cursor-pointer disabled:opacity-50"
              >
                {isResetting ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>Confirm Reset</span>
              </button>
              <button
                type="button"
                disabled={isResetting}
                onClick={() => setConfirmReset(false)}
                className="inline-flex min-h-[38px] items-center rounded-lg border border-hairline bg-canvas px-3 text-xs font-medium text-ink-secondary hover:border-accent hover:text-ink cursor-pointer"
              >
                Cancel
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-hairline bg-canvas px-3.5 py-2 text-xs font-medium text-ink-secondary transition-colors hover:border-danger/60 hover:text-ink cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Reset Defaults</span>
            </button>
          )}

          <button
            type="submit"
            data-testid="admin-profile-save-button"
            disabled={isSaving}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-ink px-4 py-2 text-xs font-medium text-canvas transition-colors hover:bg-accent hover:text-accent-ink cursor-pointer disabled:opacity-60"
          >
            {isSaving ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <Save className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>{isSaving ? 'Saving...' : 'Save Profile Changes'}</span>
          </button>
        </div>
      </div>

      <div className="mt-5 flex flex-wrap gap-2 border-b border-hairline pb-5">
        {subTabs.map(({ id, label, Icon }) => (
          <button
            key={id}
            type="button"
            data-testid={`admin-profile-subtab-${id}`}
            onClick={() => setSubTab(id)}
            className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
              subTab === id
                ? 'border-accent bg-elevated text-ink'
                : 'border-hairline bg-canvas text-ink-secondary hover:border-ink-muted hover:text-ink'
            }`}
          >
            <Icon className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
            <span>{label}</span>
          </button>
        ))}
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="mt-5 rounded-lg border border-danger/50 bg-danger/10 px-4 py-3 text-xs text-ink"
        >
          {errorMsg}
        </div>
      )}

      {subTab === 'hero' && (
        <div className="mt-6 space-y-5">
          <div className="rounded-xl border border-hairline bg-canvas p-5">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="font-mono text-xs text-accent">
                  Availability Status
                </p>
                <p className="mt-1 text-xs text-ink-secondary">
                  Display a discreet availability note in the Hero and Contact
                  sections.
                </p>
              </div>
              <label className="inline-flex cursor-pointer items-center gap-2.5 text-xs font-medium text-ink">
                <input
                  type="checkbox"
                  data-testid="admin-profile-availability-toggle"
                  checked={draft.availabilityEnabled}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      availabilityEnabled: e.target.checked,
                    }))
                  }
                  className="h-4 w-4 accent-[var(--theme-accent)]"
                />
                <span>
                  {draft.availabilityEnabled ? 'Visible' : 'Hidden'}
                </span>
              </label>
            </div>
            <input
              id="admin-profile-availability-text"
              data-testid="admin-profile-availability-text"
              type="text"
              maxLength={80}
              value={draft.availabilityText}
              onChange={(e) =>
                setDraft((prev) => ({
                  ...prev,
                  availabilityText: e.target.value,
                }))
              }
              placeholder="e.g. Available for projects & workshops"
              className="mt-4 w-full rounded-lg border border-hairline bg-surface px-4 py-2.5 text-sm text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="admin-profile-location"
              className="block font-mono text-xs text-ink-secondary"
            >
              Base Location
            </label>
            <input
              id="admin-profile-location"
              type="text"
              maxLength={100}
              value={draft.location}
              onChange={(e) =>
                setDraft((prev) => ({ ...prev, location: e.target.value }))
              }
              className="mt-2 w-full rounded-lg border border-hairline bg-canvas px-4 py-2.5 text-sm text-ink focus:border-accent focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="admin-profile-headline"
              className="block font-mono text-xs text-ink-secondary"
            >
              Hero Headline
            </label>
            <textarea
              id="admin-profile-headline"
              data-testid="admin-profile-headline"
              rows={2}
              maxLength={180}
              value={draft.headline}
              onChange={(e) =>
                setDraft((prev) => ({ ...prev, headline: e.target.value }))
              }
              className="mt-2 w-full rounded-lg border border-hairline bg-canvas px-4 py-2.5 text-sm text-ink focus:border-accent focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="admin-profile-bio"
              className="block font-mono text-xs text-ink-secondary"
            >
              Hero Bio Description
            </label>
            <textarea
              id="admin-profile-bio"
              data-testid="admin-profile-bio"
              rows={4}
              maxLength={420}
              value={draft.heroDescription}
              onChange={(e) =>
                setDraft((prev) => ({
                  ...prev,
                  heroDescription: e.target.value,
                }))
              }
              className="mt-2 w-full rounded-lg border border-hairline bg-canvas px-4 py-2.5 text-sm leading-relaxed text-ink focus:border-accent focus:outline-none"
            />
          </div>
        </div>
      )}

      {subTab === 'about' && (
        <div className="mt-6 space-y-6">
          <div>
            <label
              htmlFor="admin-profile-quote"
              className="block font-mono text-xs text-ink-secondary"
            >
              About Pull Quote
            </label>
            <textarea
              id="admin-profile-quote"
              rows={2}
              maxLength={320}
              value={draft.originQuote}
              onChange={(e) =>
                setDraft((prev) => ({ ...prev, originQuote: e.target.value }))
              }
              className="mt-2 w-full rounded-lg border border-hairline bg-canvas px-4 py-2.5 text-sm text-ink focus:border-accent focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="admin-profile-about-paragraphs"
              className="block font-mono text-xs text-ink-secondary"
            >
              About Story Paragraphs (separate paragraphs with a blank line)
            </label>
            <textarea
              id="admin-profile-about-paragraphs"
              rows={7}
              value={aboutText}
              onChange={(e) => setAboutText(e.target.value)}
              className="mt-2 w-full rounded-lg border border-hairline bg-canvas px-4 py-2.5 text-sm leading-relaxed text-ink focus:border-accent focus:outline-none"
            />
          </div>

          {/* Tech Stack Editor */}
          <div className="rounded-xl border border-hairline bg-canvas p-5">
            <p className="font-mono text-xs text-accent">Tech Stack</p>
            <div className="mt-3 flex flex-wrap gap-2">
              {draft.techStack.map((item, idx) => (
                <div
                  key={`${item}-${idx}`}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-hairline bg-surface px-2.5 py-1.5 font-mono text-xs text-ink"
                >
                  <span>{item}</span>
                  <button
                    type="button"
                    aria-label={`Remove ${item}`}
                    onClick={() =>
                      setDraft((prev) => ({
                        ...prev,
                        techStack: prev.techStack.filter((_, i) => i !== idx),
                      }))
                    }
                    className="text-ink-muted hover:text-danger cursor-pointer"
                  >
                    <Trash2 className="h-3 w-3" aria-hidden="true" />
                  </button>
                </div>
              ))}
            </div>
            <div className="mt-3 flex gap-2">
              <input
                type="text"
                data-testid="admin-profile-stack-input"
                value={newStackItem}
                onChange={(e) => setNewStackItem(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addTechStackItem();
                  }
                }}
                placeholder="Add technology (e.g. PostgreSQL)"
                className="flex-1 rounded-lg border border-hairline bg-surface px-3.5 py-2 text-xs text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none"
              />
              <button
                type="button"
                data-testid="admin-profile-stack-add"
                onClick={addTechStackItem}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-hairline bg-surface px-3.5 text-xs font-medium text-ink hover:border-accent cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Add</span>
              </button>
            </div>
          </div>

          {/* Growing Interests Editor */}
          <div className="rounded-xl border border-hairline bg-canvas p-5">
            <div className="flex items-center justify-between gap-3">
              <p className="font-mono text-xs text-accent">Growing Interests</p>
              <button
                type="button"
                onClick={addInterest}
                className="inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-hairline bg-surface px-2.5 text-[11px] font-medium text-ink hover:border-accent cursor-pointer"
              >
                <Plus className="h-3 w-3" aria-hidden="true" />
                <span>Add Interest</span>
              </button>
            </div>
            <div className="mt-4 space-y-4">
              {draft.growingInterests.map((interest, idx) => (
                <div
                  key={`${interest.index}-${idx}`}
                  className="space-y-3 rounded-lg border border-hairline bg-surface p-4"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[11px] text-accent">
                      {String(idx + 1).padStart(2, '0')}.
                    </span>
                    <button
                      type="button"
                      aria-label={`Remove interest ${interest.title}`}
                      onClick={() =>
                        setDraft((prev) => ({
                          ...prev,
                          growingInterests: prev.growingInterests.filter(
                            (_, i) => i !== idx
                          ),
                        }))
                      }
                      className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-hairline text-ink-muted hover:border-danger/60 hover:text-ink cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <input
                      type="text"
                      value={interest.title}
                      onChange={(e) =>
                        updateInterest(idx, { title: e.target.value })
                      }
                      placeholder="Interest title"
                      className="rounded-lg border border-hairline bg-canvas px-3 py-2 text-xs text-ink focus:border-accent focus:outline-none"
                    />
                    <input
                      type="text"
                      value={interest.framing}
                      onChange={(e) =>
                        updateInterest(idx, { framing: e.target.value })
                      }
                      placeholder="e.g. Active Exploration"
                      className="rounded-lg border border-hairline bg-canvas px-3 py-2 text-xs text-ink focus:border-accent focus:outline-none"
                    />
                  </div>
                  <textarea
                    rows={2}
                    value={interest.description}
                    onChange={(e) =>
                      updateInterest(idx, { description: e.target.value })
                    }
                    placeholder="Short description..."
                    className="w-full rounded-lg border border-hairline bg-canvas px-3 py-2 text-xs text-ink focus:border-accent focus:outline-none"
                  />
                  <textarea
                    rows={2}
                    value={interest.focusPoints.join('\n')}
                    onChange={(e) =>
                      updateInterest(idx, {
                        focusPoints: e.target.value.split('\n'),
                      })
                    }
                    placeholder="Focus points (one per line)"
                    className="w-full rounded-lg border border-hairline bg-canvas px-3 py-2 text-xs text-ink focus:border-accent focus:outline-none"
                  />
                </div>
              ))}
            </div>
          </div>

          {/* Education & Affiliations */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <div className="rounded-xl border border-hairline bg-canvas p-5">
              <div className="flex items-center justify-between">
                <p className="font-mono text-xs text-accent">Education</p>
                <button
                  type="button"
                  onClick={() =>
                    setDraft((prev) => ({
                      ...prev,
                      education: [
                        ...prev.education,
                        { credential: '', institution: '', period: '' },
                      ],
                    }))
                  }
                  className="inline-flex min-h-[30px] items-center gap-1 rounded-lg border border-hairline bg-surface px-2.5 text-[11px] font-medium text-ink hover:border-accent cursor-pointer"
                >
                  <Plus className="h-3 w-3" aria-hidden="true" />
                  <span>Add</span>
                </button>
              </div>
              <div className="mt-3 space-y-3">
                {draft.education.map((edu, idx) => (
                  <div
                    key={idx}
                    className="space-y-2 rounded-lg border border-hairline bg-surface p-3"
                  >
                    <input
                      type="text"
                      value={edu.credential}
                      onChange={(e) =>
                        updateEducation(idx, { credential: e.target.value })
                      }
                      placeholder="Credential / Degree"
                      className="w-full rounded-md border border-hairline bg-canvas px-3 py-1.5 text-xs text-ink focus:border-accent focus:outline-none"
                    />
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={edu.institution}
                        onChange={(e) =>
                          updateEducation(idx, { institution: e.target.value })
                        }
                        placeholder="Institution"
                        className="flex-1 rounded-md border border-hairline bg-canvas px-3 py-1.5 text-xs text-ink focus:border-accent focus:outline-none"
                      />
                      <input
                        type="text"
                        value={edu.period}
                        onChange={(e) =>
                          updateEducation(idx, { period: e.target.value })
                        }
                        placeholder="Period"
                        className="w-28 rounded-md border border-hairline bg-canvas px-3 py-1.5 text-xs text-ink focus:border-accent focus:outline-none"
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-xl border border-hairline bg-canvas p-5">
              <label
                htmlFor="admin-profile-affiliations"
                className="font-mono text-xs text-accent"
              >
                Affiliations (one per line)
              </label>
              <textarea
                id="admin-profile-affiliations"
                rows={5}
                value={affiliationsText}
                onChange={(e) => setAffiliationsText(e.target.value)}
                className="mt-3 w-full rounded-lg border border-hairline bg-surface px-3 py-2 text-xs leading-relaxed text-ink focus:border-accent focus:outline-none"
              />
            </div>
          </div>
        </div>
      )}

      {subTab === 'experience' && (
        <div className="mt-6 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <p className="text-xs text-ink-secondary">
              Add, edit, remove, or reorder roles on your Experience timeline.
              Click <span className="font-medium text-ink">Save Profile Changes</span>{' '}
              when done.
            </p>
            <button
              type="button"
              data-testid="admin-experience-add"
              onClick={addExperience}
              className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-lg border border-hairline bg-canvas px-3.5 text-xs font-medium text-ink hover:border-accent cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Add Role</span>
            </button>
          </div>

          <div className="space-y-4">
            {draft.experience.map((entry, idx) => (
              <div
                key={entry.id}
                className="space-y-3 rounded-xl border border-hairline bg-canvas p-5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-hairline pb-3">
                  <p className="font-mono text-xs text-accent">
                    {String(idx + 1).padStart(2, '0')} · {entry.role || 'Role'}
                  </p>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={idx === 0}
                      aria-label={`Move ${entry.role} up`}
                      onClick={() =>
                        setDraft((prev) => ({
                          ...prev,
                          experience: reorderListItems(prev.experience, idx, -1),
                        }))
                      }
                      className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-hairline bg-surface text-ink hover:border-accent cursor-pointer disabled:opacity-40"
                    >
                      <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === draft.experience.length - 1}
                      aria-label={`Move ${entry.role} down`}
                      onClick={() =>
                        setDraft((prev) => ({
                          ...prev,
                          experience: reorderListItems(prev.experience, idx, 1),
                        }))
                      }
                      className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-hairline bg-surface text-ink hover:border-accent cursor-pointer disabled:opacity-40"
                    >
                      <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      aria-label={`Delete ${entry.role}`}
                      onClick={() =>
                        setDraft((prev) => ({
                          ...prev,
                          experience: prev.experience.filter(
                            (_, i) => i !== idx
                          ),
                        }))
                      }
                      className="inline-flex h-8 items-center gap-1 rounded-md border border-hairline bg-surface px-2.5 text-[11px] text-ink-secondary hover:border-danger/60 hover:text-ink cursor-pointer"
                    >
                      <Trash2 className="h-3 w-3" aria-hidden="true" />
                      <span>Remove</span>
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <input
                    type="text"
                    value={entry.role}
                    onChange={(e) =>
                      updateExperience(idx, { role: e.target.value })
                    }
                    placeholder="Role Title"
                    className="rounded-lg border border-hairline bg-surface px-3 py-2 text-xs text-ink focus:border-accent focus:outline-none"
                  />
                  <input
                    type="text"
                    value={entry.organization}
                    onChange={(e) =>
                      updateExperience(idx, { organization: e.target.value })
                    }
                    placeholder="Organization"
                    className="rounded-lg border border-hairline bg-surface px-3 py-2 text-xs text-ink focus:border-accent focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <input
                    type="text"
                    value={entry.period}
                    onChange={(e) =>
                      updateExperience(idx, { period: e.target.value })
                    }
                    placeholder="e.g. 2025 – Present"
                    className="rounded-lg border border-hairline bg-surface px-3 py-2 text-xs text-ink focus:border-accent focus:outline-none"
                  />
                  <input
                    type="text"
                    value={entry.category}
                    onChange={(e) =>
                      updateExperience(idx, { category: e.target.value })
                    }
                    placeholder="e.g. Teaching"
                    className="rounded-lg border border-hairline bg-surface px-3 py-2 text-xs text-ink focus:border-accent focus:outline-none"
                  />
                  <input
                    type="text"
                    value={entry.location}
                    onChange={(e) =>
                      updateExperience(idx, { location: e.target.value })
                    }
                    placeholder="e.g. Zaria, Nigeria"
                    className="rounded-lg border border-hairline bg-surface px-3 py-2 text-xs text-ink focus:border-accent focus:outline-none"
                  />
                </div>

                <textarea
                  rows={2}
                  value={entry.description}
                  onChange={(e) =>
                    updateExperience(idx, { description: e.target.value })
                  }
                  placeholder="Role summary..."
                  className="w-full rounded-lg border border-hairline bg-surface px-3 py-2 text-xs leading-relaxed text-ink focus:border-accent focus:outline-none"
                />

                <textarea
                  rows={2}
                  value={entry.highlights.join('\n')}
                  onChange={(e) =>
                    updateExperience(idx, {
                      highlights: e.target.value.split('\n'),
                    })
                  }
                  placeholder="Highlights (one per line)"
                  className="w-full rounded-lg border border-hairline bg-surface px-3 py-2 text-xs leading-relaxed text-ink focus:border-accent focus:outline-none"
                />
              </div>
            ))}
          </div>
        </div>
      )}

      {subTab === 'contact' && (
        <div className="mt-6 space-y-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label
                htmlFor="admin-contact-email"
                className="block font-mono text-xs text-ink-secondary"
              >
                Primary Email
              </label>
              <input
                id="admin-contact-email"
                type="email"
                value={draft.email}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, email: e.target.value }))
                }
                className="mt-2 w-full rounded-lg border border-hairline bg-canvas px-3.5 py-2.5 text-sm text-ink focus:border-accent focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="admin-contact-wa-num"
                className="block font-mono text-xs text-ink-secondary"
              >
                WhatsApp Number (digits only)
              </label>
              <input
                id="admin-contact-wa-num"
                type="text"
                value={draft.whatsappNumber}
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    whatsappNumber: e.target.value.replace(/[^\d]/g, ''),
                  }))
                }
                placeholder="2348027957871"
                className="mt-2 w-full rounded-lg border border-hairline bg-canvas px-3.5 py-2.5 text-sm text-ink focus:border-accent focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="admin-contact-wa-display"
                className="block font-mono text-xs text-ink-secondary"
              >
                Phone Display Text
              </label>
              <input
                id="admin-contact-wa-display"
                type="text"
                value={draft.whatsappDisplay}
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    whatsappDisplay: e.target.value,
                  }))
                }
                placeholder="+234 802 795 7871"
                className="mt-2 w-full rounded-lg border border-hairline bg-canvas px-3.5 py-2.5 text-sm text-ink focus:border-accent focus:outline-none"
              />
            </div>
          </div>

          <div className="rounded-xl border border-hairline bg-canvas p-5">
            <div className="flex items-center justify-between gap-3">
              <p className="font-mono text-xs text-accent">
                Direct Channels &amp; Social Links
              </p>
              <button
                type="button"
                onClick={addChannel}
                className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-hairline bg-surface px-3 text-xs font-medium text-ink hover:border-accent cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Add Channel</span>
              </button>
            </div>
            <div className="mt-4 space-y-3">
              {draft.directChannels.map((ch, idx) => (
                <div
                  key={idx}
                  className="grid grid-cols-1 gap-2.5 rounded-lg border border-hairline bg-surface p-3 sm:grid-cols-12 sm:items-center"
                >
                  <input
                    type="text"
                    value={ch.label}
                    onChange={(e) =>
                      updateChannel(idx, { label: e.target.value })
                    }
                    placeholder="Label (e.g. GitHub)"
                    className="rounded-md border border-hairline bg-canvas px-3 py-2 text-xs text-ink focus:border-accent focus:outline-none sm:col-span-3"
                  />
                  <input
                    type="text"
                    value={ch.value}
                    onChange={(e) =>
                      updateChannel(idx, { value: e.target.value })
                    }
                    placeholder="Display text"
                    className="rounded-md border border-hairline bg-canvas px-3 py-2 text-xs text-ink focus:border-accent focus:outline-none sm:col-span-4"
                  />
                  <input
                    type="url"
                    value={ch.href}
                    onChange={(e) =>
                      updateChannel(idx, { href: e.target.value })
                    }
                    placeholder="https://... or mailto:..."
                    className="rounded-md border border-hairline bg-canvas px-3 py-2 text-xs text-ink focus:border-accent focus:outline-none sm:col-span-4"
                  />
                  <button
                    type="button"
                    aria-label={`Remove channel ${ch.label || idx + 1}`}
                    onClick={() =>
                      setDraft((prev) => ({
                        ...prev,
                        directChannels: prev.directChannels.filter(
                          (_, i) => i !== idx
                        ),
                      }))
                    }
                    className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-hairline text-ink-muted hover:border-danger/60 hover:text-ink cursor-pointer sm:col-span-1 sm:justify-self-end"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </form>
  );
}
