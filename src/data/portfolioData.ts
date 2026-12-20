export type JournalTopic = 'all' | 'education' | 'software' | 'ai' | 'cloud';

export interface CoreRole {
  index: string;
  title: string;
  summary: string;
  targetId: string;
}

export interface GrowingInterest {
  index: string;
  framing: string;
  title: string;
  description: string;
  focusPoints: string[];
}

export interface ExperienceEntry {
  id: string;
  period: string;
  category: string;
  location: string;
  role: string;
  organization: string;
  description: string;
  highlights: string[];
}

export interface JournalEntry {
  id: string;
  slug: string;
  topic: Exclude<JournalTopic, 'all'>;
  topicLabel: string;
  publishedLabel: string;
  title: string;
  summary: string;
  paragraphs: string[];
  externalUrl?: string;
  externalLabel?: string;
  published?: boolean;
  sortOrder?: number;
  createdAt: string;
  updatedAt: string;
}

export interface DirectChannel {
  label: string;
  value: string;
  href: string;
}

export interface FooterLink {
  id: string;
  label: string;
  href: string;
}

export interface GraphicDesignPiece {
  id: string;
  title: string;
  description: string;
  categoryLabel: string;
  format: string;
  imageUrl: string;
  imageAlt: string;
  width?: number;
  height?: number;
  byteSize?: number;
  published?: boolean;
  sortOrder?: number;
  createdAt: string;
  updatedAt: string;
}

export interface CertificateItem {
  id: string;
  title: string;
  issuer: string;
  issueDate: string;
  kind: string;
  detail: string;
  credentialUrl?: string;
  imageUrl: string;
  imageAlt: string;
  format: string;
  width?: number;
  height?: number;
  byteSize?: number;
  published?: boolean;
  sortOrder?: number;
  createdAt: string;
  updatedAt: string;
}

export interface TechProjectImage {
  id: string;
  imageUrl: string;
  alt: string;
  caption?: string;
  width?: number;
  height?: number;
  byteSize?: number;
  format?: string;
  isPrimary: boolean;
}

export interface TechProjectItem {
  id: string;
  slug: string;
  index: string;
  title: string;
  tagline: string;
  categoryLabel: string;
  role: string;
  overview: string;
  architectureNote: string;
  technologies: string[];
  highlights: string[];
  diagramVariant:
    | 'systems-blueprint'
    | 'typography-grid'
    | 'curriculum-architecture';
  images: TechProjectImage[];
  liveUrl?: string;
  repoUrl?: string;
  published?: boolean;
  sortOrder?: number;
  createdAt: string;
  updatedAt: string;
}

export interface DisplayPictureItem {
  id: 'hero-display-picture';
  imageUrl: string;
  imageAlt: string;
  caption?: string;
  format: string;
  width?: number;
  height?: number;
  byteSize?: number;
  updatedAt: string;
}

export interface CustomCvItem {
  id: 'custom-cv';
  fileName: string;
  dataUrl: string;
  byteSize: number;
  updatedAt: string;
}

export interface EducationEntry {
  credential: string;
  institution: string;
  period: string;
}

export interface EditableProfileContent {
  id: 'profile-content';
  availabilityEnabled: boolean;
  availabilityText: string;
  location: string;
  headline: string;
  heroDescription: string;
  originQuote: string;
  aboutParagraphs: string[];
  techStack: string[];
  growingInterests: GrowingInterest[];
  education: EducationEntry[];
  affiliations: string[];
  experience: ExperienceEntry[];
  email: string;
  whatsappNumber: string;
  whatsappDisplay: string;
  directChannels: DirectChannel[];
  updatedAt: string;
}

export interface PortfolioBackupSnapshot {
  version: 1;
  exportedAt: string | null;
  designs: GraphicDesignPiece[];
  certificates: CertificateItem[];
  projects: TechProjectItem[];
  journal: JournalEntry[];
  displayPicture: DisplayPictureItem | null;
  customCv: CustomCvItem | null;
  profileContent?: EditableProfileContent | null;
}

export const GRAPHIC_DESIGN_CATEGORIES = [
  'Event Flyer',
  'Educational Poster',
  'Editorial Layout',
  'Social Campaign',
] as const;

export const CERTIFICATE_KINDS = [
  'Professional Certification',
  'Hackathon & Award',
  'Teaching Credential',
  'Community Recognition',
] as const;

export const PROJECT_CATEGORIES = [
  'Full-Stack Web Platform',
  'EdTech & Classroom Tool',
  'AI & Developer Utility',
  'Design System / Frontend',
  'Community Application',
] as const;

export const JOURNAL_TOPIC_OPTIONS: {
  id: Exclude<JournalTopic, 'all'>;
  label: string;
}[] = [
  { id: 'education', label: 'Tech Education' },
  { id: 'software', label: 'Software Engineering' },
  { id: 'ai', label: 'AI & Machine Learning' },
  { id: 'cloud', label: 'Cloud Engineering' },
];

export const TECH_STACK = [
  'HTML/CSS',
  'JavaScript',
  'TypeScript',
  'React',
  'Node',
  'Python',
] as const;

export const PROFILE = {
  name: 'Abubakar Sadiq Tajudeen',
  moniker: 'BUKARR',
  location: 'Zaria, Kaduna State, Nigeria',
  email: 'Sahdheeq1001@gmail.com',
  whatsappNumber: '2348027957871',
  whatsappDisplay: '+234 802 795 7871',
  headline:
    'Building thoughtful software, visual systems, and pathways into tech literacy.',
  heroDescription:
    'Full-stack developer, graphic designer, and technology educator bridging dependable engineering, disciplined editorial visuals, and practical digital empowerment across Zaria and beyond.',
  heroVisual: {
    imageAlt:
      'Minimalist software engineering workspace showing full-stack system architecture and clean interface design',
    caption: 'Engineering · Design · Teaching · Zaria',
  },
} as const;

export const CORE_ROLES: CoreRole[] = [
  {
    index: '01',
    title: 'Full-Stack Developer',
    summary:
      'Building dependable web applications across HTML/CSS, JavaScript, TypeScript, React, Node, and Python.',
    targetId: 'projects',
  },
  {
    index: '02',
    title: 'Graphic Designer',
    summary:
      'Crafting Swiss-inspired event flyers, educational posters, and crisp editorial compositions.',
    targetId: 'design',
  },
  {
    index: '03',
    title: 'Tech Literacy Advocate',
    summary:
      'Organizing grassroots workshops, campus developer meetups, and community coding pathways in Zaria.',
    targetId: 'experience',
  },
  {
    index: '04',
    title: 'Technology Educator',
    summary:
      'Teaching foundational computing, STEM concepts, and practical digital fluency through structured classroom practice.',
    targetId: 'experience',
  },
];

export const ABOUT_JOURNEY = {
  originQuote:
    '“Every strong digital tool starts with empathy for the person using it on a modest phone, a slow connection, or their very first day in a computer lab.”',
  paragraphs: [
    'Raised and educated in Zaria, my path into software began with a curiosity for how visual communication and structured logic solve everyday friction in Nigerian classrooms and student communities.',
    'Having completed my Nigeria Certificate in Education (NCE) at Federal College of Education (now FUE), Zaria, I work at the intersection of full-stack engineering, graphic design, and technology education—building practical tools while teaching STEM and digital fundamentals.',
    'Whether designing a clear poster layout, shipping low-bandwidth web interfaces, or standing before a classroom at Ibrahim Bello Memorial, my focus remains consistent: clarity, craftsmanship, and measurable human utility.',
  ],
  education: [
    {
      credential: 'Nigeria Certificate in Education (NCE), Computer Science / Integrated Science',
      institution: 'Federal University of Education (FUE), Zaria',
      period: 'Completed',
    },
  ],
  affiliations: [
    'Google Developer Groups (GDG) Zaria',
    'Nigeria Association of Computing Students (NACOS) — FUE Zaria Chapter',
    'Logos Circle Zaria',
  ],
};

export const GROWING_INTERESTS: GrowingInterest[] = [
  {
    index: '01',
    framing: 'Active Exploration',
    title: 'AI & Machine Learning',
    description:
      'Exploring core machine learning concepts, Python-based workflows, and practical applied AI tools that support learning and everyday problem-solving.',
    focusPoints: [
      'Model fundamentals and Python data experimentation',
      'Practical applied AI and Gemma classroom workflows',
    ],
  },
  {
    index: '02',
    framing: 'Foundational Study',
    title: 'Cloud Engineering',
    description:
      'Building hands-on familiarity with cloud compute, infrastructure fundamentals, object storage, and reliable deployment pipelines grounded in HCIA Cloud Computing study.',
    focusPoints: [
      'Service deployment, compute, and networking basics',
      'Asset optimization and resilient web hosting',
    ],
  },
];

export const EXPERIENCE_TIMELINE: ExperienceEntry[] = [
  {
    id: 'ibrahim-bello-teacher',
    period: 'Dec 2026 – Present',
    category: 'Teaching',
    location: 'Zaria, Nigeria',
    role: 'Digital Technology Teacher',
    organization: 'Ibrahim Bello Memorial School',
    description:
      'Leading classroom instruction in foundational digital technology, practical computer literacy, and structured problem-solving for secondary students.',
    highlights: [
      'Designing progressive hands-on computing lessons aligned with school curriculum objectives.',
      'Guiding students through document design, safe internet practice, and computational logic.',
    ],
  },
  {
    id: 'ibrahim-bello-tp',
    period: 'Sept – Dec 2026',
    category: 'Teaching Practice',
    location: 'Zaria, Nigeria',
    role: 'Student Teacher (NCE Teaching Practice)',
    organization: 'Ibrahim Bello Memorial School',
    description:
      'Completed formal supervised teaching practice delivering Computer Studies lessons, classroom assessments, and instructional visual aids.',
    highlights: [
      'Prepared structured lesson plans, practical lab exercises, and student evaluation records.',
      'Adapted technical concepts into accessible everyday examples for diverse learners.',
    ],
  },
  {
    id: 'community-advocacy',
    period: '2025 – Present',
    category: 'Community Advocacy',
    location: 'Zaria, Nigeria',
    role: 'Tech Literacy Advocate & Community Organizer',
    organization: 'GDG Zaria · Logos Circle Zaria · Community Initiatives',
    description:
      'Championing accessible tech education, design literacy, and collaborative developer culture across Zaria communities.',
    highlights: [
      'Collaborating with Logos Circle Zaria and local developer groups on peer learning circles.',
      'Mentoring beginners on transitioning from basic computer use into web engineering and design.',
    ],
  },
  {
    id: 'nacos-organizing-secretary',
    period: '2025 – 2026',
    category: 'Student Leadership',
    location: 'FUE Zaria Chapter',
    role: 'Organizing Secretary',
    organization: 'Nigeria Association of Computing Students (NACOS)',
    description:
      'Coordinating chapter programs, event logistics, scheduling, and student engagement across departmental computing initiatives.',
    highlights: [
      'Planning and managing logistics for seminars, workshops, and student association gatherings.',
      'Coordinating publicity schedules, venue preparation, and cross-team communication.',
    ],
  },
  {
    id: 'fue-class-rep',
    period: '2022 – 2026',
    category: 'Academic Leadership',
    location: 'Zaria, Nigeria',
    role: 'Class Representative — Computer Science / Integrated Science',
    organization: 'Federal University of Education (FUE), Zaria',
    description:
      'Served for four years as primary liaison between Computer Science / Integrated Science cohorts and faculty, organizing study groups and academic updates.',
    highlights: [
      'Coordinated timetable communications, laboratory schedules, and peer revision sessions.',
      'Advocated clearly for student lab access and shared learning resources.',
    ],
  },
  {
    id: 'al-manhaj-instructor',
    period: '2022 – 2026',
    category: 'Teaching',
    location: 'Zaria, Nigeria',
    role: 'Basic STEM Teacher',
    organization: 'Al-Manhaj Academy',
    description:
      'Teaching Basic STEM (Science, Technology, Engineering, and Mathematics) to primary students through simple, engaging, hands-on lessons.',
    highlights: [
      'Introducing primary school learners to foundational science, technology, and logical thinking concepts.',
      'Using age-appropriate examples and guided activities to build early curiosity and confidence in STEM.',
    ],
  },
  {
    id: 'ncat-siwes',
    period: '2024',
    category: 'Industrial Training',
    location: 'Zaria, Nigeria',
    role: 'Web Development Intern (SIWES)',
    organization: 'Nigerian College of Aviation Technology (NCAT)',
    description:
      'Completed Student Industrial Work Experience Scheme (SIWES) training in web application engineering, UI implementation, and institutional IT workflows.',
    highlights: [
      'Built responsive web templates and assisted with internal technical documentation.',
      'Practiced disciplined version control and structured debugging in a production environment.',
    ],
  },
];

// Journal entries are managed exclusively via the /admin CMS.
export const JOURNAL_ENTRIES: JournalEntry[] = [];

export const DIRECT_CHANNELS: DirectChannel[] = [
  {
    label: 'Email',
    value: 'Sahdheeq1001@gmail.com',
    href: 'mailto:Sahdheeq1001@gmail.com',
  },
  {
    label: 'WhatsApp',
    value: '+234 802 795 7871',
    href: 'https://wa.me/2348027957871',
  },
  {
    label: 'GitHub',
    value: 'github.com/Bukarr',
    href: 'https://github.com/Bukarr',
  },
  {
    label: 'LinkedIn',
    value: 'linkedin.com/in/bukarr1001',
    href: 'https://linkedin.com/in/bukarr1001',
  },
  {
    label: 'DEV Community',
    value: 'dev.to/bukarr',
    href: 'https://dev.to/bukarr',
  },
];

export const CONTACT_TOPICS: string[] = [
  'Full-Stack Web Engineering',
  'Graphic Design & Editorial Flyers',
  'Tech Literacy Workshop / Education',
  'General Collaboration',
];

export const FOOTER_LINKS: FooterLink[] = [
  { id: 'about', label: 'About', href: '#about' },
  { id: 'projects', label: 'Projects', href: '#projects' },
  { id: 'design', label: 'Design', href: '#design' },
  { id: 'experience', label: 'Experience', href: '#experience' },
  { id: 'certifications', label: 'Certifications', href: '#certifications' },
  { id: 'journal', label: 'Journal', href: '#journal' },
  { id: 'contact', label: 'Contact', href: '#contact' },
];

export const DEFAULT_PROFILE_CONTENT: EditableProfileContent = {
  id: 'profile-content',
  availabilityEnabled: true,
  availabilityText: 'Available for projects & workshops',
  location: PROFILE.location,
  headline: PROFILE.headline,
  heroDescription: PROFILE.heroDescription,
  originQuote: ABOUT_JOURNEY.originQuote,
  aboutParagraphs: [...ABOUT_JOURNEY.paragraphs],
  techStack: [...TECH_STACK],
  growingInterests: GROWING_INTERESTS.map((item) => ({
    ...item,
    focusPoints: [...item.focusPoints],
  })),
  education: ABOUT_JOURNEY.education.map((edu) => ({ ...edu })),
  affiliations: [...ABOUT_JOURNEY.affiliations],
  experience: EXPERIENCE_TIMELINE.map((entry) => ({
    ...entry,
    highlights: [...entry.highlights],
  })),
  email: PROFILE.email,
  whatsappNumber: PROFILE.whatsappNumber,
  whatsappDisplay: PROFILE.whatsappDisplay,
  directChannels: DIRECT_CHANNELS.map((ch) => ({ ...ch })),
  updatedAt: '',
};
