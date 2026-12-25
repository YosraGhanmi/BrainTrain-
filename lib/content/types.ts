export type LocalizedString = { en: string; fr: string };

export type StatEntry = { value: number; label: LocalizedString };

export type ContactDetail = { value: string; href: string };

export type PostalAddress = { street: string; city: string; postalCode: string; country: string };

// "HH:MM", 24-hour
export type DayHours = { opens: string; closes: string };

export type ContactContent = {
  email: ContactDetail;
  phone: ContactDetail;
  location: ContactDetail;
  // The address split into parts for Google's structured data (the shown
  // address is location.value). country: two-letter code, e.g. "TN"
  address: PostalAddress;
  // One entry per weekday, Monday first. Empty opens/closes = closed that day
  hours: DayHours[];
  mapsEmbedSrc: string;
  // The number the "Écrire sur WhatsApp" button opens, as typed (spaces and
  // a leading + are fine)
  whatsapp: string;
  // The home page's contact section: a two-line heading (the second line in
  // colour), an intro, a short checklist, then the card beside it
  heading: LocalizedString;
  headingAccent: LocalizedString;
  intro: LocalizedString;
  highlights: LocalizedString[];
  cardTitle: LocalizedString;
  cardText: LocalizedString;
};

export type TimelineEntry = {
  date: LocalizedString;
  title: LocalizedString;
  logo: boolean;
  summary: LocalizedString;
  facebookUrl?: string;
};

// One stage of a multi-phase program (e.g. "Year 1 — Discover & Control") — a
// short heading plus a handful of high-level bullet points, not a
// session-by-session breakdown. Optional: most courses are single-term and
// don't need a curriculum timeline on their detail page.
export type CurriculumPhase = {
  title: LocalizedString;
  points: LocalizedString[];
};

// One of the three labels floating around the sprite on a course page
// ("Recognize"), with an icon name from HIGHLIGHT_ICON_NAMES
export type CourseHighlight = {
  icon: string;
  title: LocalizedString;
  text: LocalizedString;
};

export type CourseEntry = {
  slug: string;
  title: LocalizedString;
  icon: string;
  color: string;
  description: LocalizedString;
  sessions: number;
  price: number;
  ageGroupSlug: string;
  // On the age group page's card: the label over the picture ("Emotions",
  // hidden when empty) and one short line (the description when empty)
  category: LocalizedString;
  summary: LocalizedString;
  // YouTube link, only used when no video was uploaded
  videoUrl?: string;
  // Video uploaded from the admin (already compressed by the admin's browser),
  // its poster, and whether it is taller than wide. Shown on the course page
  // in place of the bubble robot.
  videoFile?: string;
  videoPoster?: string;
  videoPortrait?: boolean;
  image?: string;
  curriculum?: CurriculumPhase[];
  // Session length in hours; falls back to the standard class format's
  // when not set
  sessionHours?: number;
  // Course page content; empty values are hidden on the page.
  // tagline: line under the title, words wrapped in *stars* get highlighted
  // outcome: what the child can do by the end of the year
  // skills: checklist next to the outcome; tools: kits / software used
  tagline: LocalizedString;
  highlights: CourseHighlight[];
  outcome: LocalizedString;
  skills: LocalizedString[];
  tools: string[];
  // Search engine <title> and meta description of the course page; empty
  // falls back to "<title> | BrainTrain" and the description
  seoTitle: LocalizedString;
  seoDescription: LocalizedString;
  // Summer school course: only offered while the summer school is open,
  // billed monthly or for the whole season instead of the school-year plans
  summer?: boolean;
};

// Summer school settings. Summer courses stay hidden everywhere (site and
// parent portal) until the admin opens it.
export type SummerSchoolSettings = {
  enabled: boolean;
  startDate: string; // ISO date, "YYYY-MM-DD"
  endDate: string;
  // Percent off for every child after a family's first enrolled child
  familyDiscountPercent: number;
  intro: LocalizedString;
  closingNote: LocalizedString;
};

// A holiday camp ("stage de vacances"): one week-long morning camp per
// school holiday, switched on from the admin's Holiday camps page. Parents
// send a request from its own form; reception calls them back.
export type HolidayCampSeason = 'winter' | 'spring' | 'summer' | 'autumn';

export type HolidayCampWeek = {
  label: LocalizedString; // "Groupe 1"
  startDate: string; // ISO date, "YYYY-MM-DD"
  endDate: string;
  toBeConfirmed: boolean;
};

// What the camp offers one of the site's age groups, as a whole: the
// parent picks the age group and gets its whole programme, at its price
export type HolidayCampBundle = {
  ageGroupSlug: string;
  price: number; // DT
  startTime: string; // "08:30"
  endTime: string;
  programme: LocalizedString[]; // "Spike Essential", "WeDo 2.0"...
};

export type HolidayCamp = {
  enabled: boolean;
  season: HolidayCampSeason;
  title: LocalizedString; // "Vacances d'hiver"
  // The line under the title, on the page and in the popup
  // ("Inscriptions ouvertes")
  popupMessage: LocalizedString;
  intro: LocalizedString;
  // The picture on the right of the page, one per holiday (the kid and the
  // robot for winter)
  illustration: string;
  weeks: HolidayCampWeek[];
  bundles: HolidayCampBundle[];
  // Empty: the season's own colours
  colors: { background: string; highlight: string };
};

export type AgeGroupEntry = {
  slug: string;
  label: LocalizedString;
  description: LocalizedString;
  icon: string;
  image: string;
  // Ages covered, used to place children automatically from their date of
  // birth. Read from the label ("6-9 years") when not set explicitly.
  minAge: number | null;
  maxAge: number | null;
  // Named stage shown above the label on public pages ("Station 1 · Discover":
  // the station, then its name); hidden when empty
  stage: LocalizedString;
  // The age group's colour on its page (eyebrows, the highlighted word)
  color: string;
  // Shown as one page with its courses as tabs; each course's own page then
  // redirects there
  singlePage: boolean;
  page: AgeGroupPage;
};

// Standard class format shown on every course page (a course can override
// its own session length)
export type ClassFormat = {
  sessionHours: number;
  maxGroupSize: number;
};

export type SocialLink = { label: string; href: string };

// The Palmarès page (/palmares). Lists with an empty title are dropped on
// save; a competition only shows once it has at least one award line.
export type PalmaresCompetition = {
  title: LocalizedString;
  intro: LocalizedString;
  // One line each, "1re place – Prix". A line without " – " is a note
  // (e.g. a qualification) and shows without a medal.
  awards: LocalizedString[];
  image: string;
  imageAlt: LocalizedString;
};

export type PalmaresVideo = {
  title: LocalizedString;
  // Optional short highlight, e.g. "475 points sur 545"
  highlight: LocalizedString;
  description: LocalizedString;
  url: string;
  image: string;
};

// badge: the coloured label on the picture ("Interview"). image: shown at
// the top of the card. logo: the image is a logo, shown whole on white
// instead of filling the space
export type PalmaresMediaItem = {
  name: LocalizedString;
  badge: LocalizedString;
  description: LocalizedString;
  url: string;
  image: string;
  logo: boolean;
};

export type PalmaresPhoto = { src: string; alt: LocalizedString };

// How many photos the hero's "1re" can cycle through
export const PALMARES_HERO_PHOTO_SLOTS = 4;

export type PalmaresContent = {
  seoTitle: LocalizedString;
  seoDescription: LocalizedString;
  // heading: words in *stars* show in gold
  heading: LocalizedString;
  intro: LocalizedString;
  // The hero's big "1re": the photos that take turns inside the letters (the
  // first one alone for reduced-motion visitors) and the caption under it
  // ("3 x 1re place", then a line or two; line breaks are kept)
  heroPhotos: string[];
  heroCaptionTitle: LocalizedString;
  heroCaptionText: LocalizedString;
  // Beside the competitions timeline. awardsHeading: words in *stars* show
  // in colour
  awardsEyebrow: LocalizedString;
  awardsHeading: LocalizedString;
  awardsIntro: LocalizedString;
  competitions: PalmaresCompetition[];
  videosHeading: LocalizedString;
  videos: PalmaresVideo[];
  mediaHeading: LocalizedString;
  mediaIntro: LocalizedString;
  media: PalmaresMediaItem[];
  statsHeading: LocalizedString;
  stats: { value: number; label: LocalizedString }[];
  photos: PalmaresPhoto[];
};

// The Events page (/events), laid out like a journal: one story per event.
// A story's video plays from `videoFile` (our own player) when one is
// uploaded, otherwise from the Facebook video at `facebookUrl`; with neither,
// the story shows `poster` or a typographic panel. Stories without a title are
// dropped on save.
export type EventEntry = {
  id: string;
  // Small line above the title, e.g. "Inspire Talks · Édition 2"
  kicker: LocalizedString;
  title: LocalizedString;
  date: LocalizedString;
  // The line under the title
  standfirst: LocalizedString;
  // Paragraphs separated by a blank line
  body: LocalizedString;
  // One per line, "Name | Role" (the role is optional)
  speakers: LocalizedString[];
  // Full facebook.com/reel/... or facebook.com/<page>/videos/... address
  facebookUrl: string;
  videoFile: string;
  poster: string;
  // Reels are tall; a landscape video gets a wide frame instead
  portrait: boolean;
  // The Facebook post, for the "see the post" link
  postUrl: string;
};

// The "coming soon" block: the next competition
export type EventsUpcoming = {
  eyebrow: LocalizedString;
  // Words in *stars* are highlighted
  title: LocalizedString;
  tagline: LocalizedString;
  text: LocalizedString;
  // e.g. "2026 - 2027"
  dateLabel: LocalizedString;
  image: string;
  imageAlt: LocalizedString;
  facebookUrl: string;
  videoFile: string;
  poster: string;
  portrait: boolean;
};

export type EventsContent = {
  seoTitle: LocalizedString;
  seoDescription: LocalizedString;
  mastheadTitle: LocalizedString;
  mastheadTagline: LocalizedString;
  intro: LocalizedString;
  // The photos floating across the top of the page, in this order
  heroImages: string[];
  upcoming: EventsUpcoming;
  events: EventEntry[];
};

// Admin-posted announcements shown on the parent-portal dashboard — plain
// text (not localized) since the portal itself isn't localized elsewhere.
// targetAgeGroups / targetCourses: empty array = no filter on that dimension
// (visible to everyone); non-empty = only children matching one of the
// listed ageGroupSlug / courseSlug values see the post.
export type NewsPost = {
  id: string;
  title: string;
  body: string;
  createdAt: string;
  targetAgeGroups: string[];
  targetCourses: string[];
};

// Admin-pinned calendar dates ("school closed", "trophy ceremony", ...) shown
// in every matching parent's schedule calendar alongside their child's
// course sessions. Same targeting convention as NewsPost: empty array = no
// filter on that dimension (visible to everyone); non-empty = only children
// matching one of the listed ageGroupSlug / courseSlug values see it.
export type CalendarEvent = {
  id: string;
  label: string;
  date: string; // ISO date, "YYYY-MM-DD"
  color: string;
  createdAt: string;
  targetAgeGroups: string[];
  targetCourses: string[];
};

// Full-screen video at the top of the home page. `poster` is the still shown
// until the video plays (and instead of it for reduced-motion visitors). The
// same file plays with sound in the "Watch the video" popup.
export type HeroVideo = { src: string; poster: string };

// Text over the hero video. In `headline`, each line break starts a new line
// and words wrapped in *stars* take the logo's colours, alternating blue/red.
export type HeroText = { headline: LocalizedString; lead: LocalizedString };

// The four cards in the home page's programmes section. Only the text and
// photo are editable: each card's button always leads to the same place.
export const PROGRAM_KEYS = ['yearRound', 'summer', 'competitions', 'events'] as const;
export type ProgramKey = (typeof PROGRAM_KEYS)[number];
export type ProgramCard = {
  title: LocalizedString;
  subtitle: LocalizedString;
  body: LocalizedString;
  // The pill over the photo, e.g. "De 4 à 18 ans"
  badge: LocalizedString;
  // The small caps line under the divider and what follows it
  detailsLabel: LocalizedString;
  details: LocalizedString;
  image: string;
};

// The home page's "Notre méthode" section: a heading, a line under it (words
// wrapped in *stars* are highlighted) and four cards. Fixed at four:
// the grid is laid out for four across.
export const METHOD_STEP_COUNT = 4;
export type MethodStep = { title: LocalizedString; body: LocalizedString };
// The heading and paragraph above the milestones timeline on the home page
export type TimelineIntro = { heading: LocalizedString; intro: LocalizedString };

export type MethodContent = { heading: LocalizedString; intro: LocalizedString; steps: MethodStep[] };

// The Courses page (/courses) tells a story: an opening with the age group
// picker beside it, a road with one stop per chapter, then the problem,
// BrainTrain's answer, the vision, and the age group carousel. In headings,
// words wrapped in *stars* are highlighted. A point with an empty title is
// hidden.
export const COURSES_STORY_PROBLEM_COUNT = 4;
export const COURSES_STORY_ANSWER_COUNT = 4;
export const COURSES_STORY_VISION_COUNT = 3;
// The labels floating around the problem's photo (code, AI, robotics)
export const COURSES_STORY_TAG_COUNT = 3;
export type CoursesStoryPoint = { title: LocalizedString; body: LocalizedString };
export type CoursesStoryContent = {
  eyebrow: LocalizedString;
  heading: LocalizedString;
  intro: LocalizedString;
  // The note under the opening's buttons, for children who already have
  // some experience (the "Book a level test" link follows it)
  levelTestNote: LocalizedString;
  // The road under the opening: each stop's name and a short line
  problemRoadTitle: LocalizedString;
  problemRoadText: LocalizedString;
  answerRoadTitle: LocalizedString;
  answerRoadText: LocalizedString;
  visionRoadTitle: LocalizedString;
  visionRoadText: LocalizedString;
  problemEyebrow: LocalizedString;
  problemHeading: LocalizedString;
  problemIntro: LocalizedString;
  // The photo beside the problem, its description for screen readers, and
  // the labels floating around it
  problemImage: string;
  problemImageAlt: LocalizedString;
  problemTags: LocalizedString[];
  problems: CoursesStoryPoint[];
  answerEyebrow: LocalizedString;
  answerHeading: LocalizedString;
  answerIntro: LocalizedString;
  answers: CoursesStoryPoint[];
  visionEyebrow: LocalizedString;
  // The big statement; line breaks are kept
  visionHeading: LocalizedString;
  visions: CoursesStoryPoint[];
  pickHeading: LocalizedString;
  pickIntro: LocalizedString;
  // The WhatsApp messages the "Book a free trial class" and "Book a level
  // test" buttons open with, here and on the age group pages. {age} is
  // replaced by the age group ("6-9 years"); on a page without one, "({age})"
  // is left out.
  trialMessage: LocalizedString;
  levelTestMessage: LocalizedString;
};
// Every single-text field of the story, for the admin form and the reader
export const COURSES_STORY_TEXT_KEYS = [
  'eyebrow',
  'heading',
  'intro',
  'levelTestNote',
  'problemRoadTitle',
  'problemRoadText',
  'answerRoadTitle',
  'answerRoadText',
  'visionRoadTitle',
  'visionRoadText',
  'problemEyebrow',
  'problemHeading',
  'problemIntro',
  'problemImageAlt',
  'answerEyebrow',
  'answerHeading',
  'answerIntro',
  'visionEyebrow',
  'visionHeading',
  'pickHeading',
  'pickIntro',
  'trialMessage',
  'levelTestMessage',
] as const satisfies readonly (keyof CoursesStoryContent)[];
export type CoursesStoryTextKey = (typeof COURSES_STORY_TEXT_KEYS)[number];

// An age group shown as one page (its courses as tabs on /courses/<slug>)
// instead of a list of cards that each open their own page. The texts that
// differ per age group live on the age group (AgeGroupEntry.page); the ones
// below are shared. {station} is replaced by the station ("Station 3", the
// stage name before " · "), {count} by the number of courses.
export type StationPagePlan = { title: LocalizedString; text: LocalizedString };
export type StationPageContent = {
  coursesEyebrow: LocalizedString;
  coursesHeading: LocalizedString;
  coursesIntro: LocalizedString;
  payEyebrow: LocalizedString;
  payHeading: LocalizedString;
  payIntro: LocalizedString;
  // Monthly, per term, full year
  payPlans: StationPagePlan[];
  // After the family discount badge ("-5%")
  siblingNote: LocalizedString;
  ctaHeading: LocalizedString;
  ctaText: LocalizedString;
};
export const STATION_PAGE_TEXT_KEYS = [
  'coursesEyebrow',
  'coursesHeading',
  'coursesIntro',
  'payEyebrow',
  'payHeading',
  'payIntro',
  'siblingNote',
  'ctaHeading',
  'ctaText',
] as const satisfies readonly (keyof StationPageContent)[];
export type StationPageTextKey = (typeof STATION_PAGE_TEXT_KEYS)[number];
export const STATION_PAGE_PLAN_COUNT = 3;

// An age group's own texts on its one-page layout
export type AgeGroupPage = {
  // Words wrapped in *stars* show in the age group's colour
  heading: LocalizedString;
  intro: LocalizedString;
  // The caption under the coach video: who speaks, and what about
  videoTitle: LocalizedString;
  videoSubtitle: LocalizedString;
  // The coach video uploaded for this page (uploads/courses), shown in place
  // of the age group's image
  videoFile?: string;
  videoPoster?: string;
};
export const EMPTY_AGE_GROUP_PAGE: AgeGroupPage = {
  heading: { en: '', fr: '' },
  intro: { en: '', fr: '' },
  videoTitle: { en: '', fr: '' },
  videoSubtitle: { en: '', fr: '' },
};

// The "À propos" page: a flip gallery of photos beside the academy's story.
// In the heading and the story, words wrapped in *stars* are highlighted;
// the story's paragraphs are separated by a blank line. Two key facts sit
// under it, beside the "Inscrire votre enfant" button.
export type AboutFact = { value: LocalizedString; label: LocalizedString };
export type AboutContent = {
  // In flip order; never empty
  images: string[];
  // The small line above the heading, e.g. "Sousse, octobre 2023"
  eyebrow: LocalizedString;
  heading: LocalizedString;
  story: LocalizedString;
  // The last line, set larger, e.g. "Et ce n'est que le début."
  closing: LocalizedString;
  facts: AboutFact[];
};

// The questions under the contact section on the home page. The heading's
// second line shows in colour. A question can show the pre-registration
// button under its answer; line breaks in an answer are kept.
export type FaqItem = {
  question: LocalizedString;
  answer: LocalizedString;
  showPreinscriptionButton: boolean;
};
export type FaqContent = { heading: LocalizedString; headingAccent: LocalizedString; items: FaqItem[] };

export type SiteContent = {
  heroVideo: HeroVideo;
  heroText: HeroText;
  programs: Record<ProgramKey, ProgramCard>;
  method: MethodContent;
  coursesStory: CoursesStoryContent;
  stationPage: StationPageContent;
  about: AboutContent;
  // The line under the logo in the footer
  footer: { tagline: LocalizedString };
  // Google Analytics 4 measurement ID ("G-XXXXXXXXXX"); empty = no tracking
  analytics: { gaMeasurementId: string };
  sponsors: string[];
  stats: StatEntry[];
  achievementsImages: string[];
  timeline: TimelineEntry[];
  timelineIntro: TimelineIntro;
  contact: ContactContent;
  faq: FaqContent;
  socials: SocialLink[];
  palmares: PalmaresContent;
  events: EventsContent;
  courses: CourseEntry[];
  ageGroups: AgeGroupEntry[];
  news: NewsPost[];
  calendarEvents: CalendarEvent[];
  classFormat: ClassFormat;
  // Percent off for every child after a family's first enrolled child
  familyDiscountPercent: number;
  summerSchool: SummerSchoolSettings;
  holidayCamp: HolidayCamp;
  // Which one-time content updates have been applied (see
  // lib/content/store.ts, CONTENT_REVISION)
  contentRevision: number;
};
