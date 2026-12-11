import {
  GRAPHIC_DESIGN_ASSET_SLOTS,
  PROFILE_MEDIA,
  PROJECT_COVER_ASSETS,
} from './mediaAssets';
import type { DiagramVariant } from '../components/EditorialMediaFrame';

export type DesignCategory = 'all' | 'flyers' | 'identity' | 'editorial';
export type JournalTopic = 'all' | 'software' | 'ai' | 'education';

export interface RoleIdentity {
  index: string;
  title: string;
  summary: string;
  targetId: string;
}

export interface GrowingInterest {
  index: string;
  title: string;
  framing: string;
  description: string;
  focusPoints: string[];
}

export interface FeaturedProject {
  slug: string;
  index: string;
  title: string;
  categoryLabel: string;
  tagline: string;
  role: string;
  overview: string;
  architectureNote: string;
  technologies: string[];
  imageUrl: string;
  imageAlt: string;
  diagramVariant: DiagramVariant;
  liveUrl?: string;
  repoUrl?: string;
  highlights: string[];
}

export interface GraphicDesignPiece {
  id: string;
  title: string;
  category: Exclude<DesignCategory, 'all'>;
  categoryLabel: string;
  format: string;
  summary: string;
  context: string;
  imageUrl: string;
  imageAlt: string;
  aspectClass: 'aspect-[3/4]' | 'aspect-[4/3]';
}

export interface ExperienceEntry {
  id: string;
  period: string;
  category: string;
  role: string;
  organization: string;
  location: string;
  description: string;
  highlights: string[];
}

export interface CertificationItem {
  id: string;
  title: string;
  issuer: string;
  kind: 'Certification' | 'Recognition' | 'Academic';
  period?: string;
  detail: string;
}

export interface JournalEntry {
  slug: string;
  title: string;
  topic: Exclude<JournalTopic, 'all'>;
  topicLabel: string;
  publishedLabel: string;
  summary: string;
  externalUrl?: string;
  externalLabel?: string;
  paragraphs: string[];
}

export const PROFILE = {
  name: 'Abubakar Sadiq Tajudeen',
  moniker: 'BUKARR',
  location: 'Zaria, Kaduna State, Nigeria',
  email: 'Sahdheeq1001@gmail.com',
  headline: 'Building Ideas Into Digital Experiences.',
  heroDescription:
    'Abubakar Sadiq Tajudeen (BUKARR) is a Full-Stack Developer, Graphic Designer, Tech Literacy Advocate, and Technology Educator based in Zaria, Kaduna State, Nigeria—crafting accessible web software, disciplined visual systems, and practical learning initiatives.',
  heroVisual: {
    imageUrl: PROFILE_MEDIA.heroStudio,
    imageAlt:
      'Architectural schematics and dark matte hardware modules arranged on a slate desk',
    caption: 'Fig. 01 — Systems Engineering, Graphic Design & Education',
  },
};

export const CORE_ROLES: RoleIdentity[] = [
  {
    index: '01',
    title: 'Full-Stack Developer',
    summary:
      'Building offline-capable web applications, structured APIs, and responsive interfaces suited to real connectivity constraints.',
    targetId: 'projects',
  },
  {
    index: '02',
    title: 'Graphic Designer',
    summary:
      'Designing flyers, event posters, brand systems, and typographic layouts rooted in structure and visual legibility.',
    targetId: 'design',
  },
  {
    index: '03',
    title: 'Tech Literacy Advocate',
    summary:
      'Championing accessible digital understanding and student tech community organizing across Zaria and Northern Nigeria.',
    targetId: 'experience',
  },
  {
    index: '04',
    title: 'Technology Educator',
    summary:
      'Teaching foundational science, computing, and hands-on STEM & robotics concepts with clarity and patient mentorship.',
    targetId: 'experience',
  },
];

export const ABOUT_JOURNEY = {
  originQuote:
    '“I started building on a phone—with no laptop and no fast internet—convinced that constraint should never dictate the standard of what you build.”',
  paragraphs: [
    'Based in Zaria, Kaduna State, Nigeria, my work sits at the intersection of software engineering, visual communication, and technology education. Starting on a mobile device taught me to respect low-bandwidth realities, lightweight interfaces, and software that remains usable on everyday hardware.',
    'I am completing an NCE in Computer / Integrated Science at the Federal University of Education (FUE), Zaria, where I also serve as Class Representative and Organizing Secretary for the National Association of Computing Students (NACOS). Alongside classroom teaching, industrial training, and student leadership, I build software tools aimed at practical local needs in education and campus life.',
    'My design background shapes how I structure code and user flows: clarity, hierarchy, and restraint come before decoration. Whether writing TypeScript components, designing an informational flyer, or guiding students through computing fundamentals, the goal remains making complex systems approachable.',
  ],
  education: [
    {
      credential: 'NCE — Computer / Integrated Science',
      institution: 'Federal University of Education (FUE), Zaria',
      period: '2022 – 2026 (In View)',
    },
    {
      credential: 'WAEC / SSCE',
      institution: 'Secondary Education',
      period: '2022',
    },
  ],
  affiliations: [
    'NACOS — National Association of Computing Students (FUE Zaria Chapter)',
    'FUE Zaria Computer Science Class Representative Association',
    'Google Developer Group (GDG) Zaria',
    'Google Developer Group on Campus, ABU Zaria',
    'TEDx Sabon Gari',
  ],
};

export const GROWING_INTERESTS: GrowingInterest[] = [
  {
    index: '01',
    title: 'Cloud Computing',
    framing: 'Emerging Interest · Active Learning',
    description:
      'Exploring how modern web applications are deployed, networked, containerized, and maintained reliably across cloud environments.',
    focusPoints: [
      'Cloud deployment fundamentals & environment reliability',
      'Containerization concepts & reproducible builds',
      'Resource-conscious hosting for low-latency web delivery',
    ],
  },
  {
    index: '02',
    title: 'AI Engineering',
    framing: 'Emerging Interest · Active Learning',
    description:
      'Studying practical integration patterns for multimodal and language models inside everyday web applications and educational tools.',
    focusPoints: [
      'Structured model outputs & validation workflows',
      'Multimodal vision & curriculum-aligned prompting',
      'Reliability, latency, and human-in-the-loop design',
    ],
  },
  {
    index: '03',
    title: 'Emerging Technologies',
    framing: 'Emerging Interest · Active Learning',
    description:
      'Following developments in offline-first web standards, accessible computing tools, and educational technology suited to African infrastructure.',
    focusPoints: [
      'Progressive Web Apps (PWA) & local-first persistence',
      'Low-bandwidth web performance & mobile accessibility',
      'Hands-on STEM & robotics learning pathways',
    ],
  },
];

// Strictly ONLY Syllabix, Campulse, and Airis per specification
export const SELECTED_PROJECTS: FeaturedProject[] = [
  {
    slug: 'syllabix',
    index: '01',
    title: 'Syllabix',
    categoryLabel: 'EdTech Progressive Web App',
    tagline:
      'Offline-first curriculum-aligned lesson planning and assessment tool for Nigerian teachers.',
    role: 'Creator & Front-End / Full-Stack Developer',
    overview:
      'Syllabix is an offline-capable Progressive Web App built for Nigerian primary and secondary school educators. It generates structured lesson plans, pupil-ready copy notes, 39-week schemes of work, and WAEC/NECO/UBE-aligned assessments aligned with NERDC/UBE and WAEC/SSCE curricula—reducing repetitive manual preparation even in schools with intermittent internet access.',
    architectureNote:
      'Local drafts and lesson structures persist offline in IndexedDB with a Workbox service worker caching the app shell, syncing cleanly to a Supabase backend when connectivity returns.',
    technologies: [
      'React',
      'TypeScript',
      'Vite',
      'Tailwind CSS',
      'PWA / IndexedDB',
      'Supabase',
      'PDF Export',
    ],
    imageUrl: PROJECT_COVER_ASSETS.syllabix,
    imageAlt:
      'Laptop displaying a structured lesson planner interface beside teaching notebooks and curriculum sheets',
    diagramVariant: 'curriculum-architecture',
    liveUrl: 'https://syllabixng.vercel.app',
    repoUrl: 'https://github.com/Bukarr/Syllabix',
    highlights: [
      'Generates NERDC/UBE & WAEC/SSCE curriculum-aligned lesson plans and pupil copy notes',
      'Supports offline drafting via IndexedDB and Workbox service worker caching',
      'Includes PDF export, scheme-of-work planning, and multilingual UI support (English, Hausa, Yoruba, Igbo)',
    ],
  },
  {
    slug: 'campulse',
    index: '02',
    title: 'Campulse',
    categoryLabel: 'Civic & Campus Infrastructure PWA',
    tagline:
      'Lightweight, offline-capable campus maintenance reporting and triage platform for ABU Samaru Campus.',
    role: 'Full-Stack Developer & System Architect',
    overview:
      'CamPulse bridges students, lecturers, staff, and maintenance teams at Ahmadu Bello University (ABU) Samaru Campus, Zaria. Users can log geo-tagged infrastructure reports—such as water leakages, electrical faults, or network outages—while administrators triage priorities, track backlogs, and dispatch technicians through a low-bandwidth interface.',
    architectureNote:
      'Built with a React 19 PWA client and an Express + TypeScript backend backed by PostgreSQL with PostGIS geospatial queries, Server-Sent Events for live ticket status updates, and Leaflet campus mapping.',
    technologies: [
      'React 19',
      'TypeScript',
      'Node.js / Express',
      'PostgreSQL + PostGIS',
      'Tailwind CSS',
      'Leaflet',
      'Gemma 4 / Hugging Face API',
    ],
    imageUrl: PROJECT_COVER_ASSETS.campulse,
    imageAlt:
      'Dark slate tablet displaying an architectural campus grid map and drafting tools',
    diagramVariant: 'systems-blueprint',
    liveUrl: 'https://campus-abu.onrender.com',
    repoUrl: 'https://github.com/Bukarr/CamPulse',
    highlights: [
      'Offline-capable reporting queue designed for low-bandwidth campus connectivity',
      'Interactive Samaru campus mapping built with react-leaflet and PostGIS spatial queries',
      'AI-assisted maintenance triage integrated via Hugging Face Inference API',
    ],
  },
  {
    slug: 'airis',
    index: '03',
    title: 'Airis',
    categoryLabel: 'Multimodal Vision AI PWA',
    tagline:
      'Camera-based web application for instant real-world object identification and contextual guidance.',
    role: 'Creator & Developer',
    overview:
      'Airis is a browser-based Progressive Web App that uses the device camera and Google’s Gemini Vision API to identify real-world objects—such as plants, medication, or everyday equipment—and return clear, practical context directly on mobile web browsers without requiring an app store installation.',
    architectureNote:
      'Lightweight React + Vite frontend coupled with Gemini Vision inference, prioritizing fast camera capture and readable mobile typography.',
    technologies: [
      'React',
      'TypeScript',
      'Vite',
      'Gemini Vision API',
      'PWA',
    ],
    imageUrl: PROJECT_COVER_ASSETS.airis,
    imageAlt:
      'Mobile camera viewfinder capturing a botanical specimen alongside a technical calibration scale',
    diagramVariant: 'typography-grid',
    liveUrl: 'https://airis-cam.vercel.app',
    repoUrl: 'https://github.com/Bukarr/Airis',
    highlights: [
      'Real-time camera capture and object contextualization inside standard mobile browsers',
      'Zero app-store download required—accessible as an installable Progressive Web App',
      'Explores practical multimodal AI UX under lightweight mobile constraints',
    ],
  },
];

export const GRAPHIC_DESIGN_GALLERY: GraphicDesignPiece[] = [
  {
    id: 'design-01-computing-seminar',
    title: 'Campus Computing Seminar — Flyer & Poster',
    category: 'flyers',
    categoryLabel: 'Event Flyer',
    format: 'Print Suite',
    summary:
      'Modular typographic poster and companion announcement flyers engineered for clear schedule scannability.',
    context:
      'Structured around Swiss grid subdivisions, muted steel-blue surface tones, and crisp display hierarchy for mobile and print legibility.',
    imageUrl: GRAPHIC_DESIGN_ASSET_SLOTS.slot01,
    imageAlt:
      'Printed dark slate and off-white campus computing seminar poster and companion flyers',
    aspectClass: 'aspect-[3/4]',
  },
  {
    id: 'design-02-hackathon-grid',
    title: 'Systems & Structures Hackathon Flyer',
    category: 'flyers',
    categoryLabel: 'Event Flyer',
    format: 'A4 Dual Flyer',
    summary:
      'Dual-sided typographic hackathon announcement contrasting bone stock and deep slate grid layouts.',
    context:
      'Explores disciplined column rules, schedule callouts, and high-contrast monochrome hierarchy without decorative gradients.',
    imageUrl: GRAPHIC_DESIGN_ASSET_SLOTS.slot02,
    imageAlt:
      'Dual off-white and charcoal typographic hackathon flyers resting on dark slate stone',
    aspectClass: 'aspect-[3/4]',
  },
  {
    id: 'design-03-stem-robotics',
    title: 'STEM & Robotics Workshop Poster',
    category: 'flyers',
    categoryLabel: 'Educational Poster',
    format: 'A3 Print',
    summary:
      'Instructional workshop poster pairing technical schematic drawings with clear module breakdowns.',
    context:
      'Designed to make hands-on robotics, electronics, and coding workshops welcoming and structured for beginner students.',
    imageUrl: GRAPHIC_DESIGN_ASSET_SLOTS.slot03,
    imageAlt:
      'Minimalist robotics and STEM workshop poster printed on bone and slate paper',
    aspectClass: 'aspect-[3/4]',
  },
  {
    id: 'design-04-dev-conference',
    title: 'Developer Summit Architectural Poster',
    category: 'flyers',
    categoryLabel: 'Event Flyer',
    format: 'Exhibition Print',
    summary:
      'Large-format conference poster combining strict modular rules with bold condensed display lettering.',
    context:
      'Built to communicate event dates, track themes, and speaker agendas cleanly from a distance.',
    imageUrl: GRAPHIC_DESIGN_ASSET_SLOTS.slot04,
    imageAlt:
      'Framed navy-slate developer conference event poster with crisp off-white grid typography',
    aspectClass: 'aspect-[3/4]',
  },
  {
    id: 'design-05-product-launch-specimen',
    title: 'Product Launch & Type Specimen Sheet',
    category: 'identity',
    categoryLabel: 'Promotional Graphic',
    format: 'Launch Set',
    summary:
      'Promotional digital launch card paired with an architectural sans-serif specimen layout.',
    context:
      'Balances display numerals, product preview framing, and typographic proportion checks on matte paper stock.',
    imageUrl: GRAPHIC_DESIGN_ASSET_SLOTS.slot05,
    imageAlt:
      'Promotional digital product launch flyer card and typography specimen sheet on brushed slate',
    aspectClass: 'aspect-[3/4]',
  },
  {
    id: 'design-06-cs-fundamentals-chart',
    title: 'Computer Science Fundamentals Chart',
    category: 'editorial',
    categoryLabel: 'Educational Poster',
    format: 'Reference Chart',
    summary:
      'Structured visual reference summarizing computing architecture, data structures, and network flows.',
    context:
      'Created for classroom wall display and study sessions to simplify abstract algorithmic and hardware concepts.',
    imageUrl: GRAPHIC_DESIGN_ASSET_SLOTS.slot06,
    imageAlt:
      'Vertical educational computer science infographic poster clipped to a dark slate board',
    aspectClass: 'aspect-[3/4]',
  },
  {
    id: 'design-07-brand-identity-manual',
    title: 'Brand Identity & Typography Manual',
    category: 'identity',
    categoryLabel: 'Brand Systems',
    format: 'Identity Guide',
    summary:
      'Brand manual defining grid proportions, monogram geometry, color tokens, and stationery rules.',
    context:
      'Demonstrates restrained editorial brand architecture built around consistent spacing and tactile print discipline.',
    imageUrl: GRAPHIC_DESIGN_ASSET_SLOTS.slot07,
    imageAlt:
      'Open minimalist brand identity guide book and stationery pieces on dark slate',
    aspectClass: 'aspect-[4/3]',
  },
  {
    id: 'design-08-publication-cover',
    title: 'Technology Monograph Cover Design',
    category: 'editorial',
    categoryLabel: 'Editorial Composition',
    format: 'Print Study',
    summary:
      'Minimalist publication cover pairing fine geometric rules with crisp typographic hierarchy.',
    context:
      'Focuses on quiet material contrast—matte navy-charcoal cloth paired with off-white title stamping.',
    imageUrl: GRAPHIC_DESIGN_ASSET_SLOTS.slot08,
    imageAlt:
      'Matte blue-black hardcover publication featuring debossed geometric rules and crisp off-white title',
    aspectClass: 'aspect-[3/4]',
  },
  {
    id: 'design-09-modular-workshop-suite',
    title: 'Modular Workshop Promotional Suite',
    category: 'flyers',
    categoryLabel: 'Promotional Graphic',
    format: 'Print Set',
    summary:
      'Asymmetric promotional card series for technical community workshops and speaker announcements.',
    context:
      'Unifies blueprint illustrations, location schematics, and typography across multiple social and print formats.',
    imageUrl: GRAPHIC_DESIGN_ASSET_SLOTS.slot09,
    imageAlt:
      'Modular speaker spotlight and community workshop promotional print cards arranged on slate stone',
    aspectClass: 'aspect-[3/4]',
  },
  {
    id: 'design-10-literacy-workbook',
    title: 'Tech Literacy Curriculum Workbook',
    category: 'editorial',
    categoryLabel: 'Editorial Composition',
    format: 'Workbook',
    summary:
      'Clean print and diagram layout built to support hands-on digital literacy cohorts and peer mentoring.',
    context:
      'Balances generous reading margins with clear architectural diagrams so learners can annotate concepts live.',
    imageUrl: GRAPHIC_DESIGN_ASSET_SLOTS.slot10,
    imageAlt:
      'Printed digital foundations curriculum workbooks and network diagrams at a workshop table',
    aspectClass: 'aspect-[4/3]',
  },
];

export const EXPERIENCE_TIMELINE: ExperienceEntry[] = [
  {
    id: 'nacos-exco',
    period: '2025 – 2026',
    category: 'Student Leadership',
    role: 'Organizing Secretary',
    organization: 'NACOS — Federal University of Education (FUE) Zaria Chapter',
    location: 'Zaria, Kaduna State',
    description:
      'Elected Organizing Secretary (2025/26 Executive Council) of the National Association of Computing Students (NACOS), FUE Zaria chapter.',
    highlights: [
      'Coordinated chapter-level technical seminars, student workshops, meetings, and academic programmes',
      'Managed event logistics and student engagement activities connecting members with the wider Nigerian tech ecosystem',
    ],
  },
  {
    id: 'fue-class-rep',
    period: '2022 – 2026',
    category: 'Academic Representation',
    role: 'Class Representative & NCE Cohort Coordinator',
    organization: 'Federal University of Education (FUE), Zaria — Computer / Integrated Science',
    location: 'Zaria, Kaduna State',
    description:
      'Elected student representative coordinating communication and academic organization across the four-year NCE Computer / Integrated Science programme.',
    highlights: [
      'Served as General Class Representative for Computer Science students (NCE Years 2 & 3) and Integrated Science students (NCE Years 2–4)',
      'Acted as primary liaison between students and faculty for timetables, academic concerns, and peer support sessions',
    ],
  },
  {
    id: 'almanhaj-academy',
    period: '2022 – March 2026',
    category: 'Teaching & Instruction',
    role: 'Primary School Teacher (Part-Time)',
    organization: 'Almanhaj Academy, Kwangila',
    location: 'Zaria, Kaduna State',
    description:
      'Delivered instruction in science and computer-related subjects while integrating foundational digital literacy into primary classrooms.',
    highlights: [
      'Prepared lesson plans aligned with Nigerian national curriculum standards and assessed student progress',
      'Guided young learners through introductory digital literacy and structured problem-solving',
    ],
  },
  {
    id: 'ibrahim-bello-tp',
    period: 'NCE Teaching Practice',
    category: 'Teaching Practice',
    role: 'Student Teacher (Teaching Practice)',
    organization: 'Ibrahim Bello Memorial Schools',
    location: 'Zaria, Kaduna State',
    description:
      'Completed formal NCE teaching practice placement, translating pedagogical training into live classroom instruction and structured lesson delivery.',
    highlights: [
      'Planned and taught structured classroom lessons while maintaining classroom organization and student assessment records',
      'Applied practical communication strategies to help learners grasp foundational concepts step by step',
    ],
  },
  {
    id: 'ncat-siwes',
    period: 'Dec 2023 – May 2024',
    category: 'Industrial Training (SIWES)',
    role: 'SIWES Web Development Trainee',
    organization: 'Nigerian College of Aviation Technology (NCAT)',
    location: 'Zaria, Kaduna State',
    description:
      'Completed the Student Industrial Work Experience Scheme (SIWES) focused on practical web development and graphic design workflows.',
    highlights: [
      'Built and presented functional web projects during industrial training evaluation periods',
      'Served as peer coordinator, mentoring fellow trainees on HTML, CSS, JavaScript, and graphic design fundamentals',
    ],
  },
  {
    id: 'stem-tech-literacy',
    period: 'Ongoing Community Initiative',
    category: 'Tech Literacy & STEM / Robotics',
    role: 'Tech Literacy Advocate & STEM / Robotics Educator',
    organization: 'Community & Campus Initiatives',
    location: 'Zaria, Kaduna State',
    description:
      'Facilitating hands-on digital literacy sessions, peer developer mentorship, and STEM & robotics educational activities.',
    highlights: [
      'Supporting beginner learners in building foundational confidence with computers, web fundamentals, and logical thinking',
      'Participating in and facilitating STEM and robotics educational activities designed to demystify engineering for students',
    ],
  },
];

export const CERTIFICATIONS_AND_RECOGNITION: CertificationItem[] = [
  {
    id: 'anthropic-claude-code',
    title: 'Claude Code in Action',
    issuer: 'Anthropic — AI / Developer Training',
    kind: 'Certification',
    detail: 'Verified completion of Anthropic developer training on AI-assisted engineering workflows.',
  },
  {
    id: 'anthropic-ai-fluency',
    title: 'AI Fluency for Students',
    issuer: 'Anthropic — AI Literacy Programme',
    kind: 'Certification',
    detail: 'Verified certification covering foundational AI literacy, responsible usage, and structured prompting.',
  },
  {
    id: 'ncat-siwes-cert',
    title: 'SIWES Industrial Training Certificate — Web Development',
    issuer: 'Nigerian College of Aviation Technology (NCAT), Zaria',
    kind: 'Certification',
    period: '2023 – 2024',
    detail: 'Industrial training credential in web development, practical workflows, and graphic design.',
  },
  {
    id: 'hackaholics-6',
    title: '3rd Place — Wema Bank Hackaholics 6.0',
    issuer: 'ABU Zaria · Wema Bank (Team AURA)',
    kind: 'Recognition',
    period: 'August 2025',
    detail: 'Placed 3rd out of 9 competing teams during the ABU Zaria regional hackathon.',
  },
  {
    id: 'innovate-ai-26',
    title: 'Certificate of Participation — Innovate AI Conference ‘26',
    issuer: 'Innovate AI Conference',
    kind: 'Recognition',
    period: '2026',
    detail: 'Recognized participation in technical AI sessions and community exchange.',
  },
  {
    id: 'gdg-build-with-ai',
    title: 'Certificate of Participation — Build with AI',
    issuer: 'Google Developer Group (GDG) Zaria',
    kind: 'Recognition',
    period: '2025 & 2026',
    detail: 'Participated in GDG Zaria Build with AI community engineering sessions.',
  },
  {
    id: 'nacos-certificate-return',
    title: 'Certificate of Return — NACOS Organizing Secretary',
    issuer: 'NACOS FUE Zaria Chapter',
    kind: 'Academic',
    period: '2025/2026 Exco',
    detail: 'Official election credential for Organizing Secretary of the FUE Zaria Computer Science student chapter.',
  },
  {
    id: 'hod-recommendation',
    title: 'Letter of Recommendation',
    issuer: 'HOD, Department of Computer Science, FUE Zaria',
    kind: 'Academic',
    detail: 'Departmental commendation recognizing academic leadership and student representation.',
  },
];

export const JOURNAL_ENTRIES: JournalEntry[] = [
  {
    slug: 'building-syllabix-for-nigerian-teachers',
    title: 'Building Syllabix: An AI Lesson Plan Generator for Nigerian Teachers',
    topic: 'education',
    topicLabel: 'Tech Education',
    publishedLabel: 'Published on DEV Community · Jul 2026',
    summary:
      'Why curriculum-aligned lesson planning requires offline-first engineering, local syllabus awareness (NERDC/UBE & WAEC/SSCE), and mobile-friendly simplicity.',
    externalUrl:
      'https://dev.to/bukarr/building-syllabix-an-ai-lesson-plan-generator-for-nigerian-teachers-3n1p',
    externalLabel: 'Read original post on DEV',
    paragraphs: [
      'Most generic AI lesson tools assume continuous broadband, Western curriculum standards, and desktop-first workflows. In many Nigerian primary and secondary classrooms, teachers prepare lesson notes manually under tight schedules and unreliable cellular connections.',
      'Designing Syllabix meant starting from the teacher’s actual workflow: NERDC/UBE and WAEC/SSCE structures, pupil-ready copy notes, term-long schemes of work, and clean PDF exports. Storing drafts in IndexedDB and caching the application shell with a Workbox service worker ensures teachers can keep drafting even when connectivity drops.',
      'Software built for education succeeds when it respects both pedagogy and infrastructure—removing repetitive paperwork while keeping the educator firmly in control of what reaches the classroom.',
    ],
  },
  {
    slug: 'designing-for-low-bandwidth-realities',
    title: 'Engineering Web Interfaces for Low-Bandwidth Environments',
    topic: 'software',
    topicLabel: 'Software Engineering',
    publishedLabel: 'Engineering Note',
    summary:
      'Lessons learned from starting on a phone and building PWAs like CamPulse and Syllabix that stay fast on constrained networks.',
    paragraphs: [
      'When your first development environment is a smartphone over a slow mobile connection, bloated bundles and fragile network assumptions stop being abstract metrics—they become immediate blockers.',
      'Across full-stack projects, I prioritize progressive enhancement, lightweight assets, explicit offline state handling, and clear visual hierarchy over ornamental animations. Cached application shells, queued background syncs, and predictable error states make software dependable outside ideal studio conditions.',
      'Good engineering in emerging markets is not about stripping away craft; it is about directing craft toward speed, clarity, and resilience.',
    ],
  },
  {
    slug: 'approaching-ai-and-cloud-with-honesty',
    title: 'Learning Cloud Computing & AI Engineering Through Practical Builds',
    topic: 'ai',
    topicLabel: 'AI & Emerging Tech',
    publishedLabel: 'Learning Note',
    summary:
      'Reflections on moving beyond hype in AI tooling toward grounded experimentation, evaluation, and reliable deployment habits.',
    paragraphs: [
      'Exploring AI engineering and cloud infrastructure requires separating surface novelty from solid systems fundamentals. Working with vision models in Airis and triage inference in CamPulse highlighted how much traditional software craft—validation, rate limiting, clear fallback UI, and network boundaries—matters around model calls.',
      'As I deepen my study in cloud computing and AI engineering, my focus stays anchored in building small, verifiable prototypes and documenting what works, what fails, and why.',
    ],
  },
];

export const DIRECT_CHANNELS = [
  {
    label: 'Email',
    value: 'Sahdheeq1001@gmail.com',
    href: 'mailto:Sahdheeq1001@gmail.com',
  },
  {
    label: 'LinkedIn',
    value: 'linkedin.com/in/bukarr1001',
    href: 'https://linkedin.com/in/bukarr1001',
  },
  {
    label: 'GitHub',
    value: 'github.com/Bukarr',
    href: 'https://github.com/Bukarr',
  },
  {
    label: 'DEV Community',
    value: 'dev.to/bukarr',
    href: 'https://dev.to/bukarr',
  },
];

export const CONTACT_TOPICS = [
  'Full-Stack Web Engineering',
  'Graphic & Flyer Design',
  'Tech Literacy Workshop / Education',
  'General Collaboration',
];

export const FOOTER_LINKS = [
  { id: 'projects', label: 'Projects', href: '#projects' },
  { id: 'design', label: 'Design', href: '#design' },
  { id: 'certifications', label: 'Certifications', href: '#certifications' },
  { id: 'contact', label: 'Contact', href: '#contact' },
];
