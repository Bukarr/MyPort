import {
  ABOUT_JOURNEY,
  CORE_ROLES,
  DIRECT_CHANNELS,
  EXPERIENCE_TIMELINE,
  GROWING_INTERESTS,
  PROFILE,
  TECH_STACK,
  type CertificateItem,
  type CustomCvItem,
  type TechProjectItem,
} from '../data/portfolioData';

export interface CvDynamicData {
  projects?: TechProjectItem[];
  certifications?: CertificateItem[];
}

interface PdfTextLine {
  text: string;
  font: 'F1' | 'F2';
  size: number;
  x: number;
  gapBefore?: number;
  gapAfter?: number;
  ruleAfter?: boolean;
}

const PAGE_WIDTH = 595.28; // A4 pt
const PAGE_HEIGHT = 841.89;
const MARGIN_X = 48;
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN_X * 2;
const TOP_Y = PAGE_HEIGHT - 48;
const BOTTOM_Y = 52;

function toAsciiPdfSafe(value: string): string {
  return value
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/\u00B7/g, '|')
    .replace(/\u2022/g, '-')
    .replace(/\u00A0/g, ' ')
    .replace(/[^\x20-\x7E]/g, ' ');
}

function escapePdfLiteral(value: string): string {
  return toAsciiPdfSafe(value)
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

function wrapText(text: string, fontSize: number, maxWidth: number): string[] {
  const safe = toAsciiPdfSafe(text).trim();
  if (!safe) return [''];
  const approxCharWidth = fontSize * 0.51;
  const maxChars = Math.max(24, Math.floor(maxWidth / approxCharWidth));
  const words = safe.split(/\s+/);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (candidate.length <= maxChars) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

function buildCvLines(dynamicData: CvDynamicData = {}): PdfTextLine[] {
  const lines: PdfTextLine[] = [];
  const projects = dynamicData.projects ?? [];
  const certifications = dynamicData.certifications ?? [];

  const pushWrapped = (
    text: string,
    options: {
      font?: 'F1' | 'F2';
      size?: number;
      indent?: number;
      gapBefore?: number;
      gapAfter?: number;
      ruleAfter?: boolean;
    } = {}
  ) => {
    const font = options.font ?? 'F1';
    const size = options.size ?? 9.5;
    const indent = options.indent ?? 0;
    const wrapped = wrapText(text, size, CONTENT_WIDTH - indent);
    wrapped.forEach((segment, idx) => {
      lines.push({
        text: segment,
        font,
        size,
        x: MARGIN_X + indent,
        gapBefore: idx === 0 ? options.gapBefore : undefined,
        gapAfter: idx === wrapped.length - 1 ? options.gapAfter : undefined,
        ruleAfter: idx === wrapped.length - 1 ? options.ruleAfter : undefined,
      });
    });
  };

  const pushSectionHeading = (title: string) => {
    pushWrapped(title.toUpperCase(), {
      font: 'F2',
      size: 10.5,
      gapBefore: 10,
      gapAfter: 4,
      ruleAfter: true,
    });
  };

  // Header
  pushWrapped(`${PROFILE.name} (${PROFILE.moniker})`, {
    font: 'F2',
    size: 16,
    gapAfter: 2,
  });
  pushWrapped(CORE_ROLES.map((r) => r.title).join(' | '), {
    font: 'F2',
    size: 9.5,
    gapAfter: 2,
  });
  pushWrapped(
    `${PROFILE.location} | ${PROFILE.email} | WhatsApp: ${PROFILE.whatsappNumber}`,
    {
      font: 'F1',
      size: 8.8,
      gapAfter: 2,
    }
  );
  pushWrapped(
    DIRECT_CHANNELS.filter((c) => c.label !== 'Email' && c.label !== 'WhatsApp')
      .map((c) => `${c.label}: ${c.value}`)
      .join(' | '),
    {
      font: 'F1',
      size: 8.8,
      gapAfter: 6,
      ruleAfter: true,
    }
  );

  // Profile Summary
  pushSectionHeading('Profile');
  pushWrapped(PROFILE.heroDescription, { size: 9.2, gapAfter: 3 });
  pushWrapped(`Tech Stack: ${TECH_STACK.join(', ')}`, {
    font: 'F2',
    size: 8.8,
    gapAfter: 2,
  });
  pushWrapped(
    `Growing Interests (Active Learning): ${GROWING_INTERESTS.map((g) => g.title).join(', ')}`,
    { font: 'F1', size: 8.8, gapAfter: 2 }
  );

  // Experience & Leadership
  pushSectionHeading('Experience & Leadership');
  for (const item of EXPERIENCE_TIMELINE) {
    pushWrapped(`${item.role} - ${item.organization}`, {
      font: 'F2',
      size: 9.5,
      gapBefore: 4,
    });
    pushWrapped(`${item.period} | ${item.category} | ${item.location}`, {
      font: 'F1',
      size: 8.5,
      gapAfter: 1,
    });
    for (const bullet of item.highlights) {
      pushWrapped(`- ${bullet}`, { size: 8.8, indent: 10 });
    }
  }

  // Education & Affiliations
  pushSectionHeading('Education & Community Affiliations');
  for (const edu of ABOUT_JOURNEY.education) {
    pushWrapped(`${edu.credential} - ${edu.institution} (${edu.period})`, {
      font: 'F2',
      size: 9.2,
      gapBefore: 2,
    });
  }
  pushWrapped(
    `Affiliations: ${ABOUT_JOURNEY.affiliations.join(' | ')}`,
    { size: 8.8, gapBefore: 4 }
  );

  // Selected Projects (dynamically included if published)
  if (projects.length > 0) {
    pushSectionHeading('Selected Projects');
    for (const project of projects) {
      pushWrapped(`${project.title} (${project.categoryLabel}) - ${project.role}`, {
        font: 'F2',
        size: 9.5,
        gapBefore: 3,
      });
      pushWrapped(project.tagline || project.overview, { size: 8.8 });
      if (project.technologies.length > 0) {
        pushWrapped(`Stack: ${project.technologies.join(', ')}`, {
          size: 8.5,
          indent: 8,
        });
      }
      if (project.liveUrl || project.repoUrl) {
        pushWrapped(
          [project.liveUrl, project.repoUrl].filter(Boolean).join(' | '),
          { size: 8.3, indent: 8 }
        );
      }
    }
  }

  // Certifications & Recognition (dynamically included if published)
  if (certifications.length > 0) {
    pushSectionHeading('Certifications & Recognition');
    for (const cert of certifications) {
      const suffix = cert.issueDate ? ` (${cert.issueDate})` : '';
      pushWrapped(`- ${cert.title} - ${cert.issuer}${suffix}`, {
        size: 8.8,
        indent: 6,
      });
    }
  }

  return lines;
}

export function generateBukarrCvPdfBytes(
  dynamicData: CvDynamicData = {}
): Uint8Array {
  const lines = buildCvLines(dynamicData);
  const pageStreams: string[] = [];
  let commands: string[] = [];
  let y = TOP_Y;

  const flushPage = () => {
    if (commands.length > 0) {
      pageStreams.push(commands.join('\n'));
      commands = [];
    }
    y = TOP_Y;
  };

  for (const line of lines) {
    const lineHeight = line.size * 1.38;
    const needed = (line.gapBefore ?? 0) + lineHeight + (line.ruleAfter ? 6 : 0);
    if (y - needed < BOTTOM_Y) {
      flushPage();
    }

    if (line.gapBefore) {
      y -= line.gapBefore;
    }

    const baselineY = y - line.size;
    commands.push(
      `BT /${line.font} ${line.size.toFixed(1)} Tf ${line.x.toFixed(2)} ${baselineY.toFixed(2)} Td (${escapePdfLiteral(line.text)}) Tj ET`
    );

    y -= lineHeight;

    if (line.ruleAfter) {
      const ruleY = y + 2;
      commands.push(
        `0.65 w 0.72 0.75 0.80 RG ${MARGIN_X.toFixed(2)} ${ruleY.toFixed(2)} m ${(PAGE_WIDTH - MARGIN_X).toFixed(2)} ${ruleY.toFixed(2)} l S`
      );
      y -= 4;
    }

    if (line.gapAfter) {
      y -= line.gapAfter;
    }
  }
  flushPage();

  const objects: string[] = [];
  const pageCount = pageStreams.length;
  const pageObjNumbers: number[] = [];

  for (let i = 0; i < pageCount; i += 1) {
    pageObjNumbers.push(5 + i * 2);
  }

  objects.push('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');
  objects.push(
    `2 0 obj\n<< /Type /Pages /Kids [${pageObjNumbers.map((n) => `${n} 0 R`).join(' ')}] /Count ${pageCount} >>\nendobj\n`
  );
  objects.push(
    '3 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n'
  );
  objects.push(
    '4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>\nendobj\n'
  );

  for (let i = 0; i < pageCount; i += 1) {
    const pageObjNum = 5 + i * 2;
    const contentObjNum = pageObjNum + 1;
    const stream = pageStreams[i];

    objects.push(
      `${pageObjNum} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_WIDTH.toFixed(2)} ${PAGE_HEIGHT.toFixed(2)}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${contentObjNum} 0 R >>\nendobj\n`
    );
    objects.push(
      `${contentObjNum} 0 obj\n<< /Length ${stream.length} >>\nstream\n${stream}\nendstream\nendobj\n`
    );
  }

  const header = '%PDF-1.4\n';
  let body = header;
  const offsets: number[] = [0];

  for (const obj of objects) {
    offsets.push(body.length);
    body += obj;
  }

  const xrefOffset = body.length;
  let xref = `xref\n0 ${objects.length + 1}\n`;
  xref += '0000000000 65535 f \n';
  for (let i = 1; i < offsets.length; i += 1) {
    xref += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }

  const trailer = `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;
  const fullPdf = body + xref + trailer;

  const encoder = new TextEncoder();
  return encoder.encode(fullPdf);
}

export function downloadBukarrCv(dynamicData?: CvDynamicData): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return;
  }

  const pdfBytes = generateBukarrCvPdfBytes(dynamicData);
  const blob = new Blob([pdfBytes.slice()], { type: 'application/pdf' });
  const url = window.URL.createObjectURL(blob);

  const link = document.createElement('a');
  link.href = url;
  link.download = 'BUKARR-Abubakar-Sadiq-Tajudeen-CV.pdf';
  link.rel = 'noopener noreferrer';
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  window.setTimeout(() => {
    window.URL.revokeObjectURL(url);
  }, 1500);
}

export function downloadCustomCv(cv: CustomCvItem): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return;
  }

  const link = document.createElement('a');
  link.href = cv.dataUrl;
  link.download = cv.fileName || 'BUKARR-CV.pdf';
  link.rel = 'noopener noreferrer';
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}
