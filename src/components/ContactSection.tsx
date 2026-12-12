import { ArrowUpRight, Check, Copy, MessageCircle } from 'lucide-react';
import { useState, type FormEvent, type RefObject } from 'react';
import {
  CONTACT_TOPICS,
  DIRECT_CHANNELS,
  PROFILE,
} from '../data/portfolioData';
import {
  buildWhatsAppMessageUrl,
  validateContactForm,
  type ContactFormErrors,
  type ContactFormInput,
} from '../utils/portfolio';

interface ContactSectionProps {
  nameInputRef: RefObject<HTMLInputElement | null>;
}

const INITIAL_FORM: ContactFormInput = {
  name: '',
  email: '',
  topic: CONTACT_TOPICS[0],
  message: '',
};

export function ContactSection({ nameInputRef }: ContactSectionProps) {
  const [formData, setFormData] = useState<ContactFormInput>(INITIAL_FORM);
  const [errors, setErrors] = useState<ContactFormErrors>({});
  const [submittedRecord, setSubmittedRecord] = useState<ContactFormInput | null>(
    null
  );
  const [copiedBrief, setCopiedBrief] = useState(false);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const validation = validateContactForm(formData);
    if (!validation.isValid) {
      setErrors(validation.errors);
      return;
    }

    const cleaned: ContactFormInput = {
      name: formData.name.trim(),
      email: formData.email.trim(),
      topic: formData.topic,
      message: formData.message.trim(),
    };

    const whatsappUrl = buildWhatsAppMessageUrl(PROFILE.whatsappNumber, cleaned);

    if (typeof document !== 'undefined') {
      const anchor = document.createElement('a');
      anchor.href = whatsappUrl;
      anchor.target = '_blank';
      anchor.rel = 'noopener noreferrer';
      anchor.style.display = 'none';
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
    }

    setErrors({});
    setCopiedBrief(false);
    setSubmittedRecord(cleaned);
  };

  const handleCopyBrief = async () => {
    if (!submittedRecord || typeof navigator === 'undefined' || !navigator.clipboard) {
      return;
    }
    const formatted = `To: ${PROFILE.email}\nSubject: [${submittedRecord.topic}] Inquiry from ${submittedRecord.name}\nFrom: ${submittedRecord.name} (${submittedRecord.email})\n\n${submittedRecord.message}`;
    try {
      await navigator.clipboard.writeText(formatted);
      setCopiedBrief(true);
    } catch {
      setCopiedBrief(false);
    }
  };

  const handleReset = () => {
    setFormData(INITIAL_FORM);
    setErrors({});
    setCopiedBrief(false);
    setSubmittedRecord(null);
  };

  return (
    <section
      id="contact"
      aria-labelledby="contact-heading"
      className="border-b border-hairline bg-canvas py-20 md:py-24 transition-colors duration-200"
    >
      <div className="mx-auto max-w-[1200px] px-6 md:px-10">
        <div className="grid grid-cols-1 gap-12 lg:grid-cols-12 lg:gap-14">
          {/* Left Column: Direct Details & Verified Profiles */}
          <div data-reveal className="lg:col-span-5">
            <p className="font-mono text-xs tracking-wide text-accent">
              Contact
            </p>
            <h2
              id="contact-heading"
              className="mt-3 font-display text-[clamp(1.75rem,3vw,2.5rem)] font-semibold leading-[1.14] tracking-[-0.025em] text-ink"
            >
              Let’s build thoughtful digital work together.
            </h2>

            <p className="mt-5 text-sm font-normal leading-[1.72] text-ink-secondary">
              Available for full-stack web engineering, graphic design and
              editorial flyers, and technology literacy or STEM education
              workshops from {PROFILE.location}.
            </p>

            <div className="mt-8 border-t border-hairline pt-6">
              <p className="font-mono text-xs text-ink-muted">
                Base Location
              </p>
              <p className="mt-1 text-sm font-medium text-ink">
                {PROFILE.location}
              </p>
            </div>

            <div className="mt-6 border-t border-hairline pt-6">
              <h3 className="font-mono text-xs text-ink-muted">
                Direct Channels
              </h3>
              <ul className="mt-4 space-y-3">
                {DIRECT_CHANNELS.map((channel) => (
                  <li key={channel.label}>
                    <a
                      href={channel.href}
                      target={
                        channel.href.startsWith('http') ? '_blank' : undefined
                      }
                      rel={
                        channel.href.startsWith('http')
                          ? 'noopener noreferrer'
                          : undefined
                      }
                      className="group flex min-h-[44px] items-center justify-between rounded-lg border border-hairline bg-surface px-4 py-2.5 text-xs transition-colors duration-150 hover:border-accent"
                    >
                      <span className="font-mono text-ink-muted">
                        {channel.label}
                      </span>
                      <span className="inline-flex items-center gap-1.5 text-ink group-hover:text-accent">
                        <span>{channel.value}</span>
                        <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </span>
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Right Column: Validated Contact Inquiry Form */}
          <div className="lg:col-span-7">
            <div className="rounded-xl border border-hairline bg-surface p-7 md:p-9 transition-colors duration-200">
              <p className="font-mono text-xs tracking-wide text-accent">
                Project or Workshop Inquiry
              </p>
              <h3 className="mt-2 font-display text-2xl font-semibold tracking-[-0.02em] text-ink">
                Send a message
              </h3>
              <p className="mt-2 text-sm font-normal leading-[1.68] text-ink-secondary">
                Share your goals, timeline, or collaboration context below—your
                message sends directly to WhatsApp ({PROFILE.whatsappDisplay}).
              </p>

              {submittedRecord ? (
                <div
                  data-testid="contact-confirmation"
                  className="mt-8 border-t border-hairline pt-7"
                >
                  <div className="flex items-center gap-2.5 text-base font-medium text-ink">
                    <Check className="h-4 w-4 text-accent" aria-hidden="true" />
                    <span>WhatsApp message ready for {submittedRecord.name}</span>
                  </div>
                  <p className="mt-3 text-sm leading-relaxed text-ink-secondary">
                    Your inquiry regarding{' '}
                    <span className="text-ink">{submittedRecord.topic}</span>{' '}
                    has been directed to WhatsApp ({PROFILE.whatsappDisplay}). If
                    WhatsApp did not open automatically, use the button below or{' '}
                    <a
                      href={`mailto:${PROFILE.email}?subject=${encodeURIComponent(
                        `[${submittedRecord.topic}] Inquiry from ${submittedRecord.name}`
                      )}&body=${encodeURIComponent(
                        `From: ${submittedRecord.name} (${submittedRecord.email})\n\n${submittedRecord.message}`
                      )}`}
                      className="text-accent underline underline-offset-4 hover:text-ink"
                    >
                      email {PROFILE.email}
                    </a>
                    .
                  </p>
                  <div className="mt-6 flex flex-wrap items-center gap-3">
                    <a
                      href={buildWhatsAppMessageUrl(
                        PROFILE.whatsappNumber,
                        submittedRecord
                      )}
                      target="_blank"
                      rel="noopener noreferrer"
                      data-testid="whatsapp-direct-link"
                      className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-ink px-4 py-2 text-xs font-medium text-canvas transition-colors duration-150 hover:bg-accent hover:text-accent-ink"
                    >
                      <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Open WhatsApp Chat</span>
                    </a>

                    <button
                      type="button"
                      onClick={handleCopyBrief}
                      className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-accent bg-canvas px-4 py-2 text-xs font-medium text-ink transition-colors duration-150 hover:bg-accent hover:text-accent-ink cursor-pointer"
                    >
                      {copiedBrief ? (
                        <>
                          <Check className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Brief Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Copy Brief</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={handleReset}
                      className="inline-flex min-h-[40px] items-center justify-center rounded-lg border border-hairline bg-canvas px-4 py-2 text-xs font-medium text-ink-secondary transition-colors duration-150 hover:border-accent hover:text-ink cursor-pointer"
                    >
                      Send another message
                    </button>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleSubmit} noValidate className="mt-8 space-y-5">
                  <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="contact-name"
                        className="block font-mono text-xs text-ink-secondary"
                      >
                        Name
                      </label>
                      <input
                        ref={nameInputRef}
                        id="contact-name"
                        name="name"
                        type="text"
                        value={formData.name}
                        onChange={(e) =>
                          setFormData((prev) => ({
                            ...prev,
                            name: e.target.value,
                          }))
                        }
                        aria-invalid={Boolean(errors.name)}
                        aria-describedby={
                          errors.name ? 'contact-name-error' : undefined
                        }
                        placeholder="Your full name"
                        className="mt-2 min-h-[44px] w-full rounded-lg border border-hairline bg-elevated px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-muted/70 focus:border-accent focus:outline-none"
                      />
                      {errors.name && (
                        <p
                          id="contact-name-error"
                          role="alert"
                          className="mt-1.5 text-xs text-danger"
                        >
                          {errors.name}
                        </p>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor="contact-email"
                        className="block font-mono text-xs text-ink-secondary"
                      >
                        Email
                      </label>
                      <input
                        id="contact-email"
                        name="email"
                        type="email"
                        value={formData.email}
                        onChange={(e) =>
                          setFormData((prev) => ({
                            ...prev,
                            email: e.target.value,
                          }))
                        }
                        aria-invalid={Boolean(errors.email)}
                        aria-describedby={
                          errors.email ? 'contact-email-error' : undefined
                        }
                        placeholder="you@organization.com"
                        className="mt-2 min-h-[44px] w-full rounded-lg border border-hairline bg-elevated px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-muted/70 focus:border-accent focus:outline-none"
                      />
                      {errors.email && (
                        <p
                          id="contact-email-error"
                          role="alert"
                          className="mt-1.5 text-xs text-danger"
                        >
                          {errors.email}
                        </p>
                      )}
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="contact-topic"
                      className="block font-mono text-xs text-ink-secondary"
                    >
                      Inquiry Focus
                    </label>
                    <select
                      id="contact-topic"
                      name="topic"
                      value={formData.topic}
                      onChange={(e) =>
                        setFormData((prev) => ({
                          ...prev,
                          topic: e.target.value,
                        }))
                      }
                      aria-invalid={Boolean(errors.topic)}
                      aria-describedby={
                        errors.topic ? 'contact-topic-error' : undefined
                      }
                      className="mt-2 min-h-[44px] w-full rounded-lg border border-hairline bg-elevated px-3.5 py-2.5 text-sm text-ink focus:border-accent focus:outline-none"
                    >
                      {CONTACT_TOPICS.map((option) => (
                        <option key={option} value={option}>
                          {option}
                        </option>
                      ))}
                    </select>
                    {errors.topic && (
                      <p
                        id="contact-topic-error"
                        role="alert"
                        className="mt-1.5 text-xs text-danger"
                      >
                        {errors.topic}
                      </p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="contact-message"
                      className="block font-mono text-xs text-ink-secondary"
                    >
                      Project or Workshop Brief
                    </label>
                    <textarea
                      id="contact-message"
                      name="message"
                      rows={4}
                      value={formData.message}
                      onChange={(e) =>
                        setFormData((prev) => ({
                          ...prev,
                          message: e.target.value,
                        }))
                      }
                      aria-invalid={Boolean(errors.message)}
                      aria-describedby={
                        errors.message ? 'contact-message-error' : undefined
                      }
                      placeholder="Share context, goals, or timeline..."
                      className="mt-2 w-full rounded-lg border border-hairline bg-elevated px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-muted/70 focus:border-accent focus:outline-none"
                    />
                    {errors.message && (
                      <p
                        id="contact-message-error"
                        role="alert"
                        className="mt-1.5 text-xs text-danger"
                      >
                        {errors.message}
                      </p>
                    )}
                  </div>

                  <button
                    type="submit"
                    className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-ink px-5 py-2.5 text-sm font-medium text-canvas transition-colors duration-150 hover:bg-accent hover:text-accent-ink cursor-pointer"
                  >
                    <MessageCircle className="h-4 w-4" aria-hidden="true" />
                    <span>Send Message on WhatsApp</span>
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
