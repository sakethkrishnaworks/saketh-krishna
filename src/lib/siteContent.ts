import type { Festival } from './promo';
import { clientStories, upgradeStories } from './clientStories';
import { PAGE_COPY } from './pageCopy';
import { TRAINING_DEPOSIT, validFee } from './consultation';
import { ASSET_IMAGES, FAQ_DATA } from '../data';
import { FaqItem, Testimonial } from '../types';
import SK from '../../assets/sk.jpg';

export interface SiteStat {
  label: string;
  value: string;
}

export interface SiteStep {
  index: string;
  title: string;
  body: string;
}

export interface SiteTransformation {
  name: string;
  phase: string;
  before: string;
  after: string;
  note: string;
}

export interface SiteContent {
  pages: typeof PAGE_COPY;
  consultationFee: number;
  global: {
    sakethImage: string;
    akashImage: string;
    brandName: string;
    brandRole: string;
    footerDescription: string;
    footerSignature: string;
    storyImage: string;
    coachingImage: string;
    ctaTexture: string;
    portraitQuote: string;
    portraitQuoteBy: string;
  };
  contact: {
    instagram: string;
    instagramHandle: string;
    email: string;
    whatsapp: string;
    tiktok: string;
    youtube: string;
  };
  home: {
    eyebrow: string;
    titleLine1: string;
    titleLine2: string;
    intro: string;
    primaryCta: string;
    secondaryCta: string;
    clientsCoached: string;
    showStats: boolean;
    stats: SiteStat[];
    libraryEyebrow: string;
    libraryHeading: string;
    libraryCta: string;
    methodEyebrow: string;
    methodHeading: string;
    methodBody: string;
    methodCta: string;
    methodSteps: SiteStep[];
    coachingEyebrow: string;
    coachingHeading: string;
    coachingBody: string;
    coachingIncludes: string[];
    coachingFrom: string;
    coachingCta: string;
    clientsEyebrow: string;
    clientsHeading: string;
    clientsCta: string;
    faqEyebrow: string;
    faqHeading: string;
    faqBody: string;
    faqCta: string;
    ctaEyebrow: string;
    ctaTitleLine1: string;
    ctaTitleLine2: string;
    ctaBody: string;
    ctaPrimary: string;
    ctaSecondary: string;
  };
  story: {
    eyebrow: string;
    titleLine1: string;
    titleLine2: string;
    intro: string;
    portraitImage: string;
    portraitCaption: string;
    credentials: SiteStat[];
    quote: string;
    quoteAttribution: string;
    body: string;
    bodyHeading: string;
    closingParagraphs: string[];
    valuesEyebrow: string;
    valuesHeading: string;
    values: SiteStep[];
    closingEyebrow: string;
    closingHeading: string;
    closingPrimary: string;
    closingSecondary: string;
  };
  clients: {
    eyebrow: string;
    titleLine1: string;
    titleLine2: string;
    intro: string;
    facts: SiteStat[];
    workEyebrow: string;
    workHeading: string;
    workNote: string;
    transformations: SiteTransformation[];
    testimonialsEyebrow: string;
    testimonialsHeading: string;
    principlesEyebrow: string;
    principlesHeading: string;
    principlesCta: string;
    principles: SiteStep[];
    closingEyebrow: string;
    closingHeading: string;
    closingPrimary: string;
    closingSecondary: string;
  };
  training: {
    eyebrow: string;
    heading: string;
    intro: string;
    calendar: {
      eyebrow: string;
      heading: string;
      noSlotsBody: string;
      policyNote: string;
    };
    packagesEyebrow: string;
    packagesHeading: string;
    packagesBody: string;
    depositTitle: string;
    depositNote: string;
  };
  services: {
    eyebrow: string;
    heading: string;
    intro: string;
    restaurantTitle: string;
    restaurantDescription: string;
    restaurantStartingPrice: number;
    restaurantServices: string[];
    recipeTitle: string;
    recipeDescription: string;
    recipePriceMin: number;
    recipePriceMax: number;
    recipeServices: string[];
    inquiryHeading: string;
    inquirySuccess: string;
  };
  festivals: Festival[];
  clientStories: typeof clientStories;
  testimonials: Testimonial[];
  faqs: FaqItem[];
}

export const DEFAULT_SITE_CONTENT: SiteContent = {
  pages: PAGE_COPY,
  consultationFee: TRAINING_DEPOSIT,
  global: {
    sakethImage: '',
    akashImage: '/images/coaching/athlete-portrait.jpg',
    brandName: 'Fit Kaizen',
    brandRole: 'Unlock your potential',
    footerDescription:
      'Unlock your potential with personalised training, practical nutrition and consistent coaching. Built around your goals and your lifestyle.',
    footerSignature: 'Unlock your potential.',
    storyImage: SK.src,
    coachingImage: SK.src,
    ctaTexture: ASSET_IMAGES.ctaTexture,
    portraitQuote: 'Knowing how to cook is not the same as knowing how to eat.',
    portraitQuoteBy: 'Saketh Krishna · Founder',
  },
  contact: {
    instagram: 'https://instagram.com/sakethkrishna',
    instagramHandle: '@sakethkrishna',
    email: 'sakethkrishna.work@gmail.com',
    whatsapp: '',
    tiktok: 'https://tiktok.com',
    youtube: 'https://youtube.com',
  },
  home: {
    eyebrow: 'Train · Eat · Progress',
    titleLine1: 'Tired of trying different things',
    titleLine2: 'without getting consistent results?',
    intro:
      'Then Fit Kaizen has you covered.',
    primaryCta: 'Start your transformation',
    secondaryCta: 'Meet your coaches',
    clientsCoached: '100+',
    showStats: false,
    stats: [
      { label: 'Experience', value: '10+ years' },
      { label: 'Library', value: '3 cookbooks' },
      { label: 'Coaching', value: '1:1 worldwide' },
    ],
    libraryEyebrow: '01 — The Library',
    libraryHeading: 'Cookbooks built for the way you actually eat.',
    libraryCta: 'View the full library',
    methodEyebrow: '02 — The Method',
    methodHeading: 'Precision without the punishment.',
    methodBody:
      'The Fit Kaizen Method takes the discipline of a professional kitchen and turns it into something you can run from a normal home.',
    methodCta: 'Read the full story',
    methodSteps: [
      {
        index: '01',
        title: 'Audit',
        body: 'We start with what is actually on your plate — your schedule, your kitchen, your relationship with food. No generic templates.',
      },
      {
        index: '02',
        title: 'Build',
        body: 'A protocol of high-protein meals you genuinely want to eat, engineered around Indian staples and the time you really have.',
      },
      {
        index: '03',
        title: 'Sustain',
        body: 'Weekly check-ins, honest feedback, and small adjustments. The goal is not a crash. It is a way of eating you keep for life.',
      },
    ],
    coachingEyebrow: '03 — 1:1 Coaching',
    coachingHeading: 'Your goals. Your kitchen. A plan that fits.',
    coachingBody:
      'This is not a PDF and a good-luck message. It is direct access, weekly accountability, and a nutrition protocol that changes as your life changes.',
    coachingIncludes: [
      'Weekly 1:1 check-ins and WhatsApp support',
      'Macro-calibrated meals built around your kitchen',
      'Travel, eating-out, and festival strategies',
      'Progress tracking with clear, honest adjustments',
    ],
    coachingFrom: '₹7,500',
    coachingCta: 'Apply for coaching',
    clientsEyebrow: '04 — The Clients',
    clientsHeading: 'Results you can live with.',
    clientsCta: 'Meet the clients',
    faqEyebrow: '05 — Questions',
    faqHeading: 'Everything you might be wondering.',
    faqBody:
      'Still unsure which path is right? A consultation is the fastest way to get a straight answer.',
    faqCta: 'Ask in a consultation',
    ctaEyebrow: 'The next chapter',
    ctaTitleLine1: 'Stop guessing.',
    ctaTitleLine2: 'Start cooking with intent.',
    ctaBody:
      'Whether you start with a cookbook or a private consultation, the first step is the same: decide to do this properly.',
    ctaPrimary: 'Book a consultation',
    ctaSecondary: 'Browse the cookbooks',
  },
  story: {
    eyebrow: 'Meet Saketh & Akash',
    titleLine1: 'Two coaches.',
    titleLine2: 'One shared purpose.',
    intro:
      'Strength training and practical nutrition belong in the same conversation. Our partnership connects how you train, how you eat and how you build habits you can keep.',
    portraitImage: SK.src,
    portraitCaption: 'Chef Saketh Krishna',
    credentials: [
      { label: 'Background', value: 'Pastry chef' },
      { label: 'Focus', value: 'Protein-first' },
      { label: 'Community', value: '@barekitchenco' },
    ],
    quote:
      'I could make a croissant blindfolded, but I could not fuel my own body through a day without crashing.',
    quoteAttribution: 'Saketh Krishna\nFounder, Fit Kaizen',
    body:
      'Saketh was a pastry chef. He spent years in professional kitchens where butter, sugar, and cream were the foundation of everything beautiful. He could plate a dessert that looked like art. But behind the counter, his own health was falling apart.',
    bodyHeading: 'From his kitchen to yours',
    closingParagraphs: [
      'Long hours, erratic eating, and a body running on caffeine and leftover pastry — it caught up. He hit a point where he looked in the mirror and did not recognise himself. That is when he realised: knowing how to cook is not the same as knowing how to eat.',
      'So he went back to the basics. He took his culinary training and applied it to himself — not with deprivation, but with precision.',
      'He learned to reverse-engineer the flavours he loved into meals that worked for fat loss. The same techniques that made pastries indulgent could make chicken breast exciting. The same knife skills could turn meal prep into a ritual, not a chore.',
      'Saketh started posting his meals online. No fancy studio, just his stovetop and a phone camera. High-protein Indian food that did not look like hospital fare. Dosa with 30g of protein. Air fryer chicken that was actually juicy. Curries that fit macros without losing soul. The response was overwhelming — thousands of people living alone, working full-time, or juggling college and fitness, all asking the same thing: “Can you teach me?”',
      'That became the mission. Not just recipes, but a system. He built @barekitchenco as a way to bring chef-level thinking into everyday cooking for people who do not have hours to spend in the kitchen. Every recipe is designed to be meal-prep friendly, high in protein, and low in effort — because if it is not easy, you will not stick with it.',
    ],
    valuesEyebrow: '02 — The standard',
    valuesHeading: 'Three things every recipe has to earn.',
    values: [
      {
        index: '01',
        title: 'Chef-level taste',
        body: 'Trained pastry techniques applied to healthy cooking. Every bite is intentional, never an afterthought.',
      },
      {
        index: '02',
        title: 'Protein-first',
        body: '40g+ protein per meal without the blandness. Designed for muscle, satiety, and food you look forward to.',
      },
      {
        index: '03',
        title: 'Real-life practical',
        body: 'Built for solo cooks, students, and busy professionals. Meal prep that actually fits your week.',
      },
    ],
    closingEyebrow: 'Work with Saketh',
    closingHeading: 'Bring chef-level thinking into your kitchen.',
    closingPrimary: 'Book a consultation',
    closingSecondary: 'Explore the library',
  },
  clients: {
    eyebrow: 'Testimonials',
    titleLine1: 'Change you can',
    titleLine2: 'actually keep.',
    intro:
      'Clients share how coaching fit into their lives, from school football to family meals and busy workweeks.',
    facts: [
      { label: 'Format', value: '1:1' },
      { label: 'Program length', value: '1–6 months' },
      { label: 'Check-ins', value: 'Weekly' },
      { label: 'Support', value: 'WhatsApp' },
    ],
    workEyebrow: '01 — The work',
    workHeading: 'Progress deserves context.',
    workNote: 'Client photos and stories are published only with permission. Individual results vary.',
    transformations: [],
    testimonialsEyebrow: '02 — In their words',
    testimonialsHeading: 'The part that does not fit in a photo.',
    principlesEyebrow: '03 — The standard',
    principlesHeading: 'What every client gets.',
    principlesCta: 'See the coaching programs',
    principles: [
      {
        index: '01',
        title: 'No crash diets',
        body: 'Aggressive deficits produce short-term photos and long-term rebounds. We build a pace you can hold.',
      },
      {
        index: '02',
        title: 'Real food first',
        body: 'Indian kitchens, familiar ingredients, and recipes that taste like food — not a punishment.',
      },
      {
        index: '03',
        title: 'Honest accountability',
        body: 'Weekly check-ins mean small drift gets corrected early, before it becomes another restart.',
      },
    ],
    closingEyebrow: 'Your turn',
    closingHeading: 'The next story could be yours.',
    closingPrimary: 'Apply for coaching',
    closingSecondary: 'Start with a cookbook',
  },
  training: {
    eyebrow: 'Training & consultations',
    heading: 'Your goals. A connected coaching plan.',
    intro:
      'Explore training and nutrition coaching with Saketh and Akash. Start with a consultation about your goals, experience and routine. The {fee} discovery call fee is redeemable against your first coaching membership.',
    calendar: {
      eyebrow: 'Available dates',
      heading: 'Consultation calendar',
      noSlotsBody:
        'Published dates are highlighted above. New dates open as the admin publishes them — check back soon, or message',
      policyNote:
        'Slots are published by the admin. A held slot expires if payment is not completed.',
    },
    packagesEyebrow: 'Training programs',
    packagesHeading: 'Choose the level of support.',
    packagesBody:
      'Every program starts with a consultation. The {fee} fee is redeemable in full against your first coaching membership.',
    depositTitle: 'Consultation & membership credit',
    depositNote:
      'Your {fee} discovery call fee is redeemable in full against your first coaching membership. Share your booking reference with your coach before enrolment. Cancellations and no-shows are non-refundable.',
  },
  services: {
    eyebrow: 'Services',
    heading: 'For businesses and serious food projects.',
    intro:
      'Menu engineering, recipe development, and kitchen systems for brands that care about the plate.',
    restaurantTitle: 'Restaurant Consulting',
    restaurantDescription:
      'Healthy menu engineering for restaurants, cafes, and cloud kitchens — from recipe development to kitchen workflow and cost control.',
    restaurantStartingPrice: 10000,
    restaurantServices: [
      'Menu engineering',
      'Recipe development',
      'Healthy menu design',
      'Kitchen workflow',
      'Cost control',
      'Staff training',
    ],
    recipeTitle: 'Recipe Development',
    recipeDescription:
      'Custom healthy recipes for brands, cafes, and products — tested, macro-calculated, and ready to launch.',
    recipePriceMin: 3000,
    recipePriceMax: 15000,
    recipeServices: ['Healthy recipes', 'Air fryer recipes', 'Cafe menus', 'Product recipes'],
    inquiryHeading: 'Request a quote',
    inquirySuccess: 'Inquiry received. We reply within 48 hours on your registered email.',
  },
  festivals: [],
  clientStories,
  testimonials: [],
  faqs: FAQ_DATA,
};

type JsonObject = Record<string, unknown>;

function isObject(value: unknown): value is JsonObject {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function mergeValue(base: unknown, patch: unknown): unknown {
  if (Array.isArray(base)) {
    return Array.isArray(patch) ? patch : base;
  }
  if (isObject(base)) {
    const next: JsonObject = {};
    for (const key of Object.keys(base)) {
      next[key] = mergeValue(base[key], isObject(patch) ? patch[key] : undefined);
    }
    if (isObject(patch)) {
      for (const key of Object.keys(patch)) {
        if (!(key in next)) next[key] = patch[key];
      }
    }
    return next;
  }
  if (patch === undefined || patch === null) return base;
  if (typeof base === typeof patch) return patch;
  if (typeof base === 'number' && typeof patch === 'string' && patch.trim() !== '') {
    const parsed = Number(patch);
    if (Number.isFinite(parsed)) return parsed;
  }
  return patch;
}

/** Deep-merge whatever is stored in Supabase over the bundled defaults. */
export function normalizeSiteContent(raw: unknown): SiteContent {
  const merged = mergeValue(DEFAULT_SITE_CONTENT, raw) as SiteContent;
  // Older CMS documents contain a full snapshot of the former solo brand.
  // Upgrade its public identity once; current-brand customisations still win.
  if (
    isObject(raw) &&
    isObject(raw.global) &&
    ['Saketh Krishna', 'Train Hard · Eat Smart'].includes(String(raw.global.brandName))
  ) {
    merged.global = {
      ...merged.global,
      brandName: DEFAULT_SITE_CONTENT.global.brandName,
      brandRole: DEFAULT_SITE_CONTENT.global.brandRole,
      footerDescription: DEFAULT_SITE_CONTENT.global.footerDescription,
      footerSignature: DEFAULT_SITE_CONTENT.global.footerSignature,
      storyImage: DEFAULT_SITE_CONTENT.global.storyImage,
      coachingImage: DEFAULT_SITE_CONTENT.global.coachingImage,
    };
    for (const key of ['eyebrow', 'titleLine1', 'titleLine2', 'intro', 'primaryCta', 'secondaryCta'] as const) {
      merged.home[key] = DEFAULT_SITE_CONTENT.home[key];
    }
    for (const key of ['eyebrow', 'titleLine1', 'titleLine2', 'intro'] as const) {
      merged.story[key] = DEFAULT_SITE_CONTENT.story[key];
    }
    merged.training.heading = DEFAULT_SITE_CONTENT.training.heading;
    merged.training.intro = DEFAULT_SITE_CONTENT.training.intro;
    merged.training.packagesBody = DEFAULT_SITE_CONTENT.training.packagesBody;
    merged.training.depositTitle = DEFAULT_SITE_CONTENT.training.depositTitle;
    merged.training.depositNote = DEFAULT_SITE_CONTENT.training.depositNote;
    merged.faqs = DEFAULT_SITE_CONTENT.faqs;
    merged.clients.transformations = merged.clients.transformations.filter((item) =>
      !['Marcus', 'Elena'].includes(item.name)
    );
    merged.testimonials = merged.testimonials.filter((item) =>
      !['test-1', 'test-2', 'test-3'].includes(item.id)
    );
  }
  for (const key of ['brandRole', 'footerDescription'] as const) {
    merged.global[key] = merged.global[key].replaceAll('Akash × Saketh', 'Saketh × Akash').replaceAll('Akash and Saketh', 'Saketh and Akash');
  }
  if (['By Saketh × Akash', 'By Akash × Saketh'].includes(merged.global.brandRole)) {
    merged.global.brandRole = DEFAULT_SITE_CONTENT.global.brandRole;
  }
  for (const key of ['eyebrow', 'intro'] as const) {
    merged.home[key] = merged.home[key].replaceAll('Akash × Saketh', 'Saketh × Akash').replaceAll('Akash and Saketh', 'Saketh and Akash');
  }
  merged.story.eyebrow = merged.story.eyebrow.replaceAll('Akash & Saketh', 'Saketh & Akash');
  merged.training.intro = merged.training.intro.replaceAll('Akash and Saketh', 'Saketh and Akash');
  // Only upgrade the previous bundled defaults in saved snapshots.
  if (isObject(raw) && !(isObject(raw.pages) && isObject(raw.pages.Home) && 'progressSteps' in raw.pages.Home)) {
    const old = {eyebrow:'Online coaching · Fit Kaizen',titleLine1:'Unlock your',titleLine2:'potential.',
      intro:'Personalised training, practical nutrition and consistent coaching — built around your goals and your lifestyle.'};
    for(const field of Object.keys(old) as (keyof typeof old)[]){
      if(merged.home[field]===old[field]) merged.home[field]=DEFAULT_SITE_CONTENT.home[field];
    }
  }
  if (merged.global.coachingImage === '/images/coaching/competition.jpg') merged.global.coachingImage = SK.src;
  if (!validFee(merged.consultationFee)) merged.consultationFee = TRAINING_DEPOSIT;
  merged.pages.Coaches.akashProfile = merged.pages.Coaches.akashProfile.replace(/^Training & performance$/m,'Fitness and lifestyle coach');
  merged.clientStories = upgradeStories(merged.clientStories);
  return merged;
}

export const SITE_CONTENT_UPDATED_EVENT = 'saketh-site-content-updated';

export function emitSiteContentUpdate(): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(SITE_CONTENT_UPDATED_EVENT));
}
