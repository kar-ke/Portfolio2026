export interface GreetingItem {
  readonly text: string;
  readonly englishVersion: string;
  readonly language: string;
  readonly langCode: string;
}

export interface NavLinkItem {
  readonly id: 'about' | 'work' | 'workflow';
  readonly label: string;
  readonly href: string;
}

/**
 * Single photo reference — swap this path (or import a new image)
 * to replace the Polaroid portrait with your own photograph.
 */
export const HERO_PORTRAIT_SRC = '/assets/aistudio/image_3c6051a0.png';

export const HERO_PORTRAIT_DESCRIPTION =
  'Hero Polaroid portrait of Karthikeyan';

export const HERO_PORTRAIT_ALT =
  'Black-and-white portrait of Karthikeyan looking upward in profile';

export const HERO_PORTRAIT_CAPTION = 'me_01.jpg';

export const PORTFOLIO_COPY = {
  brandName: 'Karke',
  nameHeading: 'I am Karthikeyan',
  roleHeading: 'Product & Visual Designer.',
  introParagraph:
    'Based in India, designing thoughtful digital experiences. Previously at Sciflare, where I worked on how fans build teams and play fantasy sports. On the side, Im building Kanakku, an open-source POS',
  ctaLabel: 'Get in Touch',
  contactEmail: 'karthikramesh.work@gmail.com',
  contactPhone: '+91 9498875422',
  contactPhoneHref: 'tel:+919498875422',
  whatsappUrl: 'https://wa.me/919498875422',
  linkedinUrl: 'https://www.linkedin.com/in/karke',
  xUrl: 'https://x.com/karke',
  githubUrl: 'https://github.com/kar-ke',
  behanceUrl: 'https://www.behance.net/karthikeyan_ramesh',
  resumePdfUrl: '/assets/aistudio/karthikeyan_resume.pdf',
  resumePreviewImageUrl: '/assets/aistudio/karthikeyan_resume_sheet.png',
  resumeDownloadName: 'karthikeyan_resume.pdf',
  locationLabel: 'Based in India',
} as const;

export interface HeroCompanyMention {
  readonly name: string;
  readonly logoSrc: string;
}

export const HERO_INTRO_COMPANIES: readonly HeroCompanyMention[] = [
  {
    name: 'Sciflare',
    logoSrc: '/assets/aistudio/sciflare_logo_f1e53634.png',
  },
  {
    name: 'Kanakku',
    logoSrc: '/assets/aistudio/kanakku_logo_07804b07.png',
  },
] as const;

export const NAV_LINKS: readonly NavLinkItem[] = [
  { id: 'work', label: 'Work', href: '#work' },
  { id: 'about', label: 'About', href: '#other-world' },
  { id: 'workflow', label: 'Playground', href: '#playground' },
] as const;

export const MULTILINGUAL_GREETINGS: readonly GreetingItem[] = [
  { text: 'Hello', englishVersion: 'hello', language: 'English', langCode: 'en' },
  { text: 'Hola', englishVersion: 'hola', language: 'Spanish', langCode: 'es' },
  { text: 'Olá', englishVersion: 'ola', language: 'Portuguese', langCode: 'pt' },
  { text: 'Ciao', englishVersion: 'ciao', language: 'Italian', langCode: 'it' },
  { text: 'Hallo', englishVersion: 'hallo', language: 'German', langCode: 'de' },
  { text: 'Bonjour', englishVersion: 'bonjour', language: 'French', langCode: 'fr' },
  { text: 'வணக்கம்', englishVersion: 'vanakkam', language: 'Tamil', langCode: 'ta' },
  { text: 'こんにちは', englishVersion: 'konnichiwa', language: 'Japanese', langCode: 'ja' },
  { text: 'നമസ്കാരം', englishVersion: 'namaskaram', language: 'Malayalam', langCode: 'ml' },
  { text: 'ನಮಸ್ಕಾರ', englishVersion: 'namaskara', language: 'Kannada', langCode: 'kn' },
  { text: 'नमस्ते', englishVersion: 'namaste', language: 'Hindi', langCode: 'hi' },
  { text: 'నమస్కారం', englishVersion: 'namaskaram', language: 'Telugu', langCode: 'te' },
] as const;

export type AboutReadingMode = 'story' | 'tldr';

export interface AboutStorySegment {
  readonly text: string;
  readonly keepInTldr: boolean;
}

export interface AboutStoryParagraph {
  readonly id: string;
  readonly segments: readonly AboutStorySegment[];
}

export const ABOUT_STORY_PARAGRAPHS: readonly AboutStoryParagraph[] = [
  {
    id: 'origins-2015',
    segments: [
      {
        text: 'It all started in 2015, when my dad bought our first Android phone. ',
        keepInTldr: false,
      },
      {
        text: 'I was just a curious kid who went down a rabbit hole of apps',
        keepInTldr: true,
      },
      {
        text: ', launchers, widgets, and icon packs. While everyone else used their phones, I was busy redesigning mine every week. ',
        keepInTldr: false,
      },
      {
        text: 'Looking back, I was probably doing UI exploration before I even knew what UI was.',
        keepInTldr: true,
      },
    ],
  },
  {
    id: 'college-days',
    segments: [
      {
        text: 'In my college days, I was heavily into fine arts, dance, and photography, doing everything I could to get an OD and bunk classes. On a random day, I somehow won a Photoshop competition despite knowing little more than the Pen Tool, a victory that still surprises me.',
        keepInTldr: false,
      },
    ],
  },
  {
    id: 'ddc-lockdown',
    segments: [
      {
        text: 'After graduation, I joined DDC as a UI Developer. But while building products, I found myself far more interested in the screens than the code behind them. During the lockdown, I finally connected the dots. ',
        keepInTldr: false,
      },
      {
        text: 'I realized that building digital products combined everything I loved: how things work, how they look, and how they make people feel.',
        keepInTldr: true,
      },
    ],
  },
  {
    id: 'sciflare-switch',
    segments: [
      {
        text: 'That realization eventually led me to switch careers and join Sciflare as a UI UX Designer.',
        keepInTldr: true,
      },
    ],
  },
  {
    id: 'today-craft',
    segments: [
      {
        text: 'Today, I design digital products for the same reason I spent hours customizing Android phones as a kid.',
        keepInTldr: false,
      },
    ],
  },
] as const;

export function getFullAboutText(
  paragraphs: readonly AboutStoryParagraph[] = ABOUT_STORY_PARAGRAPHS,
): string {
  return paragraphs
    .map((p) => p.segments.map((s) => s.text).join(''))
    .join('\n\n');
}

export function getTldrAboutText(
  paragraphs: readonly AboutStoryParagraph[] = ABOUT_STORY_PARAGRAPHS,
): string {
  return paragraphs
    .map((p) =>
      p.segments
        .filter((s) => s.keepInTldr)
        .map((s) => s.text.trim())
        .join(' '),
    )
    .filter((line) => line.length > 0)
    .join('\n\n');
}

export type ProjectThumbnailVariant =
  | 'getset11'
  | 'sciflare'
  | 'invictus11'
  | 'deductiveclouds';

export interface SelectedWorkProject {
  readonly id: string;
  readonly company: string;
  readonly displayName: string;
  readonly brandMonogram: string;
  readonly brandBgClass: string;
  readonly title: string;
  readonly summary: string;
  readonly highlightBadge: string;
  readonly badges: readonly [string, string];
  readonly ctaLabel: string;
  readonly role: string;
  readonly timeline: string;
  readonly team: string;
  readonly eyebrow: string;
  readonly subtitle: string;
  readonly deliverables: readonly string[];
  readonly caseStudyPoints: readonly string[];
  readonly thumbnailVariant: ProjectThumbnailVariant;
  readonly thumbnailSrc: string;
  readonly thumbnailAlt: string;
  readonly iconSrc?: string;
}

export const SELECTED_WORK_PROJECTS: readonly SelectedWorkProject[] = [
  {
    id: 'getset11',
    company: 'AISLEMATE',
    displayName: 'Aislemate',
    brandMonogram: 'AM',
    brandBgClass: 'bg-[#111827] text-white',
    iconSrc: '/assets/aistudio/aislemate_fevicon_8f83cfec.png',
    title: 'Turning grocery lists into aisle routes & one-tap checkout',
    summary:
      'Grounded in research with 60+ shoppers, I designed an in-store companion that eliminates blind aisle hunting and checkout queues—turning any shopping list into a live aisle-by-aisle route, building your bill as you scan, and letting you pay in one tap.',
    highlightBadge: '60+ Shoppers Researched · 3 End-to-End Flows',
    badges: ['60+ Shoppers Researched', '3 End-to-End Flows'],
    ctaLabel: 'View case study',
    role: 'Researcher, UI Designer',
    timeline: '4 Weeks',
    team: 'Concept Design · Solo End-to-End',
    eyebrow: 'CONCEPT DESIGN · MOBILE APP',
    subtitle:
      'An in-store grocery companion connecting planning, navigation, item validation, and self-checkout',
    deliverables: ['User Research', 'Mobile App UI', 'End-to-End Flows'],
    caseStudyPoints: [
      'Combined qualitative interviews and a 60+ participant survey to uncover why finding products and waiting in queues break in-store shopping.',
      'Designed three end-to-end flows—list to basket, search to basket, and discover—powered by real-time POS data and crowd intelligence.',
      'Replaced post-shopping checkout with scan-as-you-pick cart building and aisle-by-aisle routing to eliminate backtracking and queue waits.',
    ],
    thumbnailVariant: 'getset11',
    thumbnailSrc: '/assets/aistudio/img_1_f642dcc5.png',
    thumbnailAlt: 'Aislemate smart grocery shopping mobile app showcase',
  },
  {
    id: 'sciflare',
    company: 'SCIFLARE',
    displayName: 'Sciflare',
    brandMonogram: 'SF',
    brandBgClass: 'bg-[#5B47E0] text-white',
    title: 'Sports API monitoring & white-label fantasy suite',
    summary:
      'Redesigned the company brand, website, and positioning while crafting white-label fantasy sports products (Krazy11, Scorecard) across web and mobile. Introduced an API monitoring dashboard that boosted B2B client retention.',
    highlightBadge: '+20% Client Retention · 4 Inbound Clients',
    badges: ['+20% Client Retention', '4 Inbound Clients'],
    ctaLabel: 'View case study',
    role: 'UI/UX Designer',
    timeline: 'Nov 2024 – Sep 2025',
    team: '2 UI/UX Designers & 2 Product Managers',
    eyebrow: 'B2B SPORTS TECH, 2025',
    subtitle: 'Real-time API observability and white-label fantasy experiences',
    deliverables: ['B2B Dashboard', 'White-Label Apps', 'Brand Redesign'],
    caseStudyPoints: [
      'Introduced a live API monitoring dashboard for sports API clients that contributed to a 20% increase in client retention.',
      'Redesigned the company website, logo, and positioning, helping drive 4 major inbound clients including Dream11.',
      'Designed cross-platform white-label fantasy sports products including Krazy11 and Scorecard, plus the InnovateX visual system for 200+ attendees.',
    ],
    thumbnailVariant: 'sciflare',
    thumbnailSrc: '/assets/aistudio/img_2_15f535c0.png',
    thumbnailAlt: 'Selected work project 2 mobile interface showcase',
  },
  {
    id: 'invictus11',
    company: 'INVICTUS11',
    displayName: 'Invictus11',
    brandMonogram: 'I11',
    brandBgClass: 'bg-[#0F766E] text-white',
    title: 'Design engineering web app & launch site',
    summary:
      'Embedded in the core product team handling both visual design and front-end engineering for the web app and marketing website. Built modular, production-ready interfaces rapidly using Figma MCP and Claude Code.',
    highlightBadge: 'Design + Front-End Engineering',
    badges: ['Design + Front-End', 'Figma MCP Workflow'],
    ctaLabel: 'View case study',
    role: 'Freelance Design Engineer',
    timeline: 'Aug 2026 – Oct 2026',
    team: 'Core Product & Front-End Engineering',
    eyebrow: 'DESIGN ENGINEERING, 2026',
    subtitle: 'Bridging visual craft and production code from Figma to launch',
    deliverables: ['Web App UI', 'Front-End Code', 'Marketing Website'],
    caseStudyPoints: [
      'Owned visual design and responsive front-end implementation for both the Invictus11 web application and public marketing site.',
      'Accelerated design-to-production handoff using AI-assisted workflows combining Figma MCP and Claude Code.',
      'Built reusable, accessible UI components with consistent typography, motion, and responsive layouts across viewports.',
    ],
    thumbnailVariant: 'invictus11',
    thumbnailSrc: '/assets/aistudio/img_3_0b02b75d.png',
    thumbnailAlt: 'Selected work project 3 mobile interface showcase',
  },
  {
    id: 'deductiveclouds',
    company: 'DEDUCTIVECLOUDS',
    displayName: 'Deductiveclouds',
    brandMonogram: 'DC',
    brandBgClass: 'bg-[#1D4ED8] text-white',
    title: 'Visualizing AI analytics for enterprise teams',
    summary:
      'Designed and built the front-end of X-ray, an AI-driven analytics platform in ReactJS. Turned raw CSV model outputs into clear interactive charts and accessible tables across 16+ data-heavy views for faster decisions.',
    highlightBadge: '16+ Data-Heavy Analytics Views',
    badges: ['16+ Analytics Views', 'ReactJS & Chart.js'],
    ctaLabel: 'View case study',
    role: 'UI Developer',
    timeline: 'Feb 2022 – Sep 2023',
    team: '1 UI Developer, 2 Data Scientists & 3 Engineers',
    eyebrow: 'AI ANALYTICS PLATFORM, 2023',
    subtitle: 'Turning raw AI model outputs into scannable enterprise dashboards',
    deliverables: ['ReactJS Front-End', 'Data Visualization', 'Enterprise UI'],
    caseStudyPoints: [
      'Designed and built 16+ data-intensive interfaces including filterable tables and KPI views for business stakeholders.',
      'Converted raw AI CSV outputs into clear, interactive visualizations using Highcharts and Chart.js.',
      'Improved scanability and decision speed across complex analytics workflows using HTML, CSS, JavaScript, and ReactJS.',
    ],
    thumbnailVariant: 'deductiveclouds',
    thumbnailSrc: '/assets/aistudio/img_4_1f9fbb52.png',
    thumbnailAlt: 'Selected work project 4 mobile stamp collection showcase',
  },
] as const;

export interface ExperienceRoleItem {
  readonly id: string;
  readonly role: string;
  readonly company: string;
  readonly period: string;
}

export interface EducationItem {
  readonly id: string;
  readonly degree: string;
  readonly institution: string;
  readonly period: string;
}

export const EXPERIENCE_ROLES: readonly ExperienceRoleItem[] = [
  {
    id: 'invictus11',
    role: 'Freelance Design Engineer',
    company: 'Invictus11',
    period: '2026',
  },
  {
    id: 'getset11',
    role: 'Freelance Product Designer',
    company: 'GetSet11',
    period: '2025 – 2026',
  },
  {
    id: 'sciflare',
    role: 'UI/UX Designer',
    company: 'Sciflare Technologies',
    period: '2024 – 2025',
  },
  {
    id: 'deductiveclouds',
    role: 'UI Developer',
    company: 'Deductiveclouds Solutions',
    period: '2022 – 2023',
  },
] as const;

export const EDUCATION_ITEMS: readonly EducationItem[] = [
  {
    id: 'kongu-bsc',
    degree: 'BSc in Computer Science',
    institution: 'Kongu Arts and Science College',
    period: '2017 – 2020',
  },
] as const;

export const EXPERIENCE_SKILLS: readonly string[] = [
  'UI/UX Design',
  'Figma',
  'Product Thinking',
  'Design Systems',
  'Prototyping',
  'AI Prototyping',
  'React & Front-End',
] as const;

export interface DailyToolItem {
  readonly id: string;
  readonly name: string;
  readonly logoUrl: string;
}

export const DAILY_TOOL_STACK: readonly DailyToolItem[] = [
  {
    id: 'figma',
    name: 'Figma',
    logoUrl:
      'https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/figma/figma-original.svg',
  },
  {
    id: 'framer',
    name: 'Framer',
    logoUrl: 'https://cdn.simpleicons.org/framer/111111',
  },
  {
    id: 'cursor',
    name: 'Cursor',
    logoUrl: 'https://cdn.simpleicons.org/cursor/111111',
  },
  {
    id: 'google-ai-studio',
    name: 'Google AI Studio',
    logoUrl:
      'https://cdn.jsdelivr.net/npm/@lobehub/icons-static-svg@latest/icons/aistudio.svg',
  },
  {
    id: 'claude',
    name: 'Claude',
    logoUrl:
      'https://cdn.jsdelivr.net/npm/@lobehub/icons-static-svg@latest/icons/claude-color.svg',
  },
  {
    id: 'chatgpt',
    name: 'ChatGPT',
    logoUrl:
      'https://cdn.jsdelivr.net/npm/@lobehub/icons-static-svg@latest/icons/openai.svg',
  },
  {
    id: 'adobe-photoshop',
    name: 'Adobe Photoshop',
    logoUrl:
      'https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/photoshop/photoshop-original.svg',
  },
  {
    id: 'adobe-illustrator',
    name: 'Adobe Illustrator',
    logoUrl:
      'https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/illustrator/illustrator-original.svg',
  },
  {
    id: 'lottiefiles',
    name: 'LottieFiles',
    logoUrl: 'https://cdn.simpleicons.org/lottiefiles/00DDB3',
  },
] as const;

