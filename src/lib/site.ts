// Single source of truth for site-wide constants.
// NOTE: the live site is served from the www host, so the canonical URL uses www.
// If you ever move the primary domain, change it here only.
export const siteConfig = {
  name: "ProjectDuniya",
  title: "ProjectDuniya | Final Year Project Ideas, Coding Help & Academic Guidance",
  description:
    "Final year project ideas, coding help, AI, web development, thesis and data analysis guidance for students worldwide - delivered online with clear explanations and viva preparation.",
  url: "https://www.projectduniya.com",
  // Blog hub (WordPress) - lives on a subdomain. Single source of truth for every blog link.
  blogUrl: "https://blogs.projectduniya.com",
  ogImage: "/og-default.jpg", // 1200x630
  logo: "/logo-512.png",
  phone: "+918391808784",
  phoneDisplay: "8391808784",
  email: "projectduniya.help@gmail.com",
  whatsapp: "https://wa.me/918391808784",
  instagram: "https://www.instagram.com/projectduniya.help?igsh=aGl6aDdtbzFmaHJs",
  telegram: "https://t.me/HiringAlertt",
  facebook: "https://www.facebook.com/profile.php?id=61580355323239",
  address: "Kolkata, West Bengal, India",
  areaServed: "Worldwide",
  gaId: "G-5FWVS9WJXT",
  formEndpoint: "https://formspree.io/f/meoarbod",
  // Owner-editable business claims. Keep only what you can substantiate.
  claims: {
    projectsLabel: "1000+",
    experienceLabel: "4+ Years",
  },
  // Set active:false (or edit the text) when the offer ends - it controls the top bar.
  promo: {
    active: true,
    text: "First-time users: 40% off + free resume checkup",
  },
  // New Year popup (see src/components/OfferPopup.tsx). Everything shown in the popup lives here.
  // Set enabled:false to switch it off. Dates are IST (+05:30); the popup and the "Offer" button
  // only appear between startsAt and endsAt. Change `id` for a new campaign so it counts as a
  // first visit again. Test any time by opening any page with ?offer=preview
  offer: {
    enabled: true,
    id: "newyear-2027",
    badge: "New Year Special",
    dateLabel: "1 - 7 January 2027",
    startsAt: "2027-01-01T00:00:00+05:30",
    endsAt: "2027-01-07T23:59:59+05:30",
    headline: "Start 2027 with a head start",
    highlight: "40% OFF",
    subline: "your first project with ProjectDuniya",
    perks: [
      "Valid on Mini, Final Year and Research projects",
      "Free 15-minute project planning call",
      "Free resume checkup included",
    ],
    code: "NEWYEAR27",
    whatsappMessage: "Hi ProjectDuniya, I'd like to claim the New Year offer (code NEWYEAR27).",
    terms: "For first-time users. Please confirm the offer with our team before you order.",
    reopenAfterHours: 6,
  },
  keywords: [
    "final year project ideas",
    "fyp ideas for computer science",
    "final year project help online",
    "coding help for students",
    "capstone project help",
    "python projects for students",
    "web development projects",
    "AI and machine learning projects",
    "thesis writing help",
    "data analysis projects",
    "viva preparation",
    "software testing services for students",
    "mini project ideas",
    "BCA MCA B.Tech project help",
    "Power BI dashboard development",
  ],
};

export type SiteConfig = typeof siteConfig;
