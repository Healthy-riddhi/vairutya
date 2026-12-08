export type Product = {
  id: string;
  slug: string;
  brand: string;
  name: string;
  description: string;
  price: number;
  currency: "EUR" | "INR";
  image: string;
  /** Optional extra gallery images (the main `image` is always shown first). */
  gallery?: string[];
  badge?: "New Arrival" | "Best Seller";
  tags?: string[];
  /** Optional Google title / description set in Strapi. Empty: the name and description are used. */
  seoTitle?: string;
  seoDescription?: string;
};

export type Workshop = {
  id: string;
  slug: string;
  category: string;
  title: string;
  description: string;
  image: string;
  schedule: string; // e.g. "Oct 24, 6:00 PM" or "Self-paced Access"
  ctaLabel: string; // "Register Now" | "Watch Workshop"
  durationHours?: number;
  price?: number;
};

export type BlogPost = {
  id: string;
  slug: string;
  category: string; // combined label, e.g. "Hair Health · 8 min read"
  title: string;
  excerpt: string;
  image: string;
};

export type TimeSlot = string;

export type ProductDetailTab = {
  id: string;
  label: string;
  /** Free-text paragraphs, optionally under small headings. */
  sections?: { heading?: string; body: string }[];
  /** Label/value rows, e.g. dimensions and weight. */
  specs?: { label: string; value: string }[];
  /** Highlighted note shown under the tab content. */
  note?: { heading: string; body: string };
};

export type ProductDetail = {
  tags: string[];
  /** Classic supplement layout (Benefits / Ingredients / How to Use). */
  benefits?: string[];
  ingredients?: string;
  howToUse?: string;
  /** Custom tabs. When present, these replace the classic three tabs. */
  tabs?: ProductDetailTab[];
};

export type Recipe = {
  slug: string;
  title: string;
  tag: string;
  description: string;
  time: string;
  image: string;
  stats: { label: string; bold?: boolean }[];
  /** Downloadable PDF, if one is uploaded in Strapi. */
  pdfUrl?: string;
};

export type ArticleImage = {
  src: string;
  width: number;
  height: number;
  alt: string;
};

export type ArticleSection = {
  heading?: string;
  /** Blocks separated by a blank line in Strapi. A block can be a paragraph, a bullet list or a numbered list. */
  paragraphs: string[];
  image?: ArticleImage;
  caption?: string;
};

export type Article = {
  slug: string;
  category: string;
  title: string;
  heroImage: string;
  sections: ArticleSection[];
  ctaTitle: string;
  ctaBody: string;
  ctaButton: string;
  /** Where the call-to-action button goes, e.g. "/shop/silver-tongue-scraper". No button if empty. */
  ctaHref?: string;
};

export type WorkshopDetail = {
  slug: string;
  category: string;
  title: string;
  heroImage: string;
  /** Width ÷ height of the banner image, when Strapi knows it. The banner takes this shape so the picture isn't cropped. */
  heroRatio?: number;
  durationLabel: string;
  priceLabel: string;
  /** The price in paise / cents for this visitor's site (rupees on the English site, euros on the French one). 0 = free. */
  priceMinor?: number;
  currency?: "INR" | "EUR";
  about: string[];
  menu?: string[];
  notes?: string[];
  dates: { label: string; value: string }[];
  /** Time slots offered on every date (e.g. 10:00 AM – 12:00 PM). Absent when the workshop has none. */
  slots?: { label: string; value: string }[];
  /**
   * Ticket types (single seat, duo pass...) priced for this visitor's currency. Absent when the workshop has none;
   * an empty list means it has passes but none is priced in this currency yet.
   */
  passes?: { value: string; label: string; seats: number; priceMinor: number }[];
};

export type WorkshopFull = WorkshopDetail & {
  id: string;
  /** Short blurb for cards. */
  description: string;
  /** e.g. "Oct 24, 6:00 PM" or "Self-paced Access". */
  schedule: string;
  ctaLabel: string;
  /** Small label on the workshops list cards. */
  listTag: string;
  /** Optional heading for the list section. Empty: the page says "Menu". */
  menuTitle?: string;
  /** Show 1, 2, 3 beside the list lines instead of dots. */
  menuNumbered?: boolean;
  /** Photos shown with the About text. Empty: none. */
  gallery?: { src: string; alt: string; width: number; height: number }[];
};

export type ConsultationContent = {
  headline: string;
  intro: string;
  primaryCta: string;
  helpTitle: string;
  helpParagraphs: string[];
  journeyTitle: string;
  journeySteps: { title: string; description: string }[];
  includedTitle: string;
  includedIntro: string;
  includedItems: { title: string; description: string }[];
  closingTitle: string;
  closingBody: string;
  secondaryCta: string;
};
