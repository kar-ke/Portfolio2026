export interface NavLinkItem {
  readonly id: 'about' | 'work' | 'workflow';
  readonly label: string;
  readonly href: string;
}

export const PORTFOLIO_COPY = {
  brandName: 'Karke',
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

export const NAV_LINKS: readonly NavLinkItem[] = [
  { id: 'work', label: 'Work', href: '#work' },
  { id: 'about', label: 'About', href: '#other-world' },
  { id: 'workflow', label: 'Playground', href: '#playground' },
] as const;
