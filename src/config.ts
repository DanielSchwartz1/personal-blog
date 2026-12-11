// Site-wide settings. Everything personal that shows up on every page.
export const SITE = {
  url: 'https://blog.schwartzdaniel.com',
  title: 'Daniel Schwartz',
  // Used on the About page and in the author line under each post.
  role: 'Site Reliability Engineer',
  description:
    'Notes on network analysis, packet captures, automation and running reliable systems — written by Daniel Schwartz.',
  bio: 'I write about the things I debug, build and automate: networks, packet captures, Kubernetes and the tooling around them.',
  // First lines on the home page.
  intro: "Hi, I'm Daniel. I write about networks, packet captures, automation and running reliable systems — mostly things I had to figure out the hard way.",
  author: {
    name: 'Daniel Schwartz',
    // Used in structured data (JSON-LD) as the author's profile page.
    url: 'https://schwartzdaniel.com/',
  },
  // Circle crop of content/about/portrait.*: focal point in % of the photo's
  // width (x) and height (y), and how far to zoom in (1 = whole width).
  portrait: { x: 49, y: 29, zoom: 1.9 },
  // Main website, linked in the header.
  mainSite: 'https://schwartzdaniel.com',
  // Photography site, mentioned on the About page.
  photosSite: 'https://photos.schwartzdaniel.com',
  // Shown on the About page only.
  links: [
    { label: 'LinkedIn', href: 'https://www.linkedin.com/in/danielschwartz1/' },
    { label: 'GitHub', href: 'https://github.com/DanielSchwartz1' },
  ],
  // Legal pages are added at build time (not part of this repo).
  legal: [
    { label: 'Impressum', href: '/impressum.html' },
    { label: 'Privacy', href: '/dataprivacy.html' },
  ],
  locale: 'en-US',
} as const;
