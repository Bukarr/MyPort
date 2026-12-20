import {
  PROFILE,
  type EditableProfileContent,
} from '../data/portfolioData';

function escapeVCardValue(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/\r?\n/g, '\\n')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,');
}

export function buildVCardContent(profile: EditableProfileContent): string {
  const email = profile.email.trim() || PROFILE.email;
  const phoneDigits = profile.whatsappNumber.replace(/[^\d]/g, '');
  const phoneIntl = phoneDigits ? `+${phoneDigits}` : `+${PROFILE.whatsappNumber}`;
  const location = profile.location.trim() || PROFILE.location;
  const lines: string[] = [
    'BEGIN:VCARD',
    'VERSION:3.0',
    `FN:${escapeVCardValue(PROFILE.name)}`,
    'N:Tajudeen;Abubakar Sadiq;;;',
    `NICKNAME:${escapeVCardValue(PROFILE.moniker)}`,
    `TITLE:${escapeVCardValue('Full-Stack Developer, Graphic Designer & Technology Educator')}`,
    `EMAIL;TYPE=INTERNET:${escapeVCardValue(email)}`,
    `TEL;TYPE=CELL,VOICE:${escapeVCardValue(phoneIntl)}`,
    `ADR;TYPE=HOME:;;${escapeVCardValue(location)};;;;`,
  ];

  for (const channel of profile.directChannels) {
    const href = channel.href.trim();
    if (/^https?:\/\//i.test(href) && !href.includes('wa.me/')) {
      lines.push(`URL:${href}`);
    }
  }

  lines.push(
    `NOTE:${escapeVCardValue(profile.headline.trim() || PROFILE.headline)}`,
    'END:VCARD'
  );

  return `${lines.join('\r\n')}\r\n`;
}

export function downloadVCard(profile: EditableProfileContent): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const content = buildVCardContent(profile);
  const blob = new Blob([content], { type: 'text/vcard;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = 'bukarr-contact.vcf';
  anchor.style.display = 'none';
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
