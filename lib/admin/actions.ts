'use server';

import path from 'path';
import crypto from 'crypto';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { readContent, writeContent } from '@/lib/content/store';
import { normalizeGaId } from '@/lib/analytics/ga';
import { deleteUpload, saveUpload, uploadExists, type UploadFolder } from '@/lib/uploads';
import { resolveCourseVideoFields, SERVER_MAX_POSTER_BYTES, SERVER_MAX_VIDEO_BYTES, unusedVideoFiles } from '@/lib/course-video';
import { setMessageRead, deleteMessage as deleteMessageEntry } from '@/lib/messages/store';
import { checkCredentials, createSessionToken, SESSION_COOKIE_NAME, SESSION_TTL_MS } from '@/lib/auth/session';
import { endAdminSession } from '@/lib/auth/admin-revocation';
import { clearFailures, lockedForMs, minutesLeft, recordFailure, signInRules } from '@/lib/auth/rate-limit';
import { captchaPasses } from '@/lib/captcha/turnstile';
import { requireAdmin, requireAdminOnly } from '@/lib/admin/guard';
import { destroyPortalSession } from '@/lib/portal-auth/session';
import {
  upsertDbPricingRule,
  deleteDbPricingRulesByAgeGroup,
  deleteDbPricingRulesByCourse,
} from '@/lib/db/pricing';
import { listDbCourseSessionsByCourse, updateDbCourseSession } from '@/lib/db/sessions';
import { SCHOOL_YEAR_PLAN_TYPES, SUMMER_PLAN_TYPES, summerTerm } from '@/lib/content/summer';
import { DEFAULT_SESSION_TERM } from '@/lib/scheduling/slots';
import {
  PROGRAM_KEYS,
  PALMARES_HERO_PHOTO_SLOTS,
  COURSES_STORY_TEXT_KEYS,
  STATION_PAGE_TEXT_KEYS,
  EMPTY_AGE_GROUP_PAGE,
  type CoursesStoryContent,
  type CoursesStoryTextKey,
  type StationPageContent,
  type StationPageTextKey,
  type TimelineEntry,
  type LocalizedString,
  type PalmaresCompetition,
  type PalmaresContent,
  type PalmaresMediaItem,
  type PalmaresPhoto,
  type PalmaresVideo,
  type EventEntry,
  type SiteContent,
} from '@/lib/content/types';

function localizedField(formData: FormData, name: string): LocalizedString {
  return {
    en: String(formData.get(`${name}_en`) ?? '').trim(),
    fr: String(formData.get(`${name}_fr`) ?? '').trim(),
  };
}

// Public pages under app/[locale] now render with ISR (`revalidate = 300`)
// instead of force-dynamic, so an admin edit no longer shows up on the very
// next request automatically — call this after every `writeContent()` to
// invalidate the cached HTML for both locales immediately instead of waiting
// out the revalidate window.
function revalidatePublicContent(): void {
  revalidatePath('/[locale]', 'layout');
}

// ---------------------------------------------------------------------------
// Auth
// ---------------------------------------------------------------------------

export async function login(formData: FormData): Promise<void> {
  const email = String(formData.get('email') ?? '');
  const password = String(formData.get('password') ?? '');
  // 5 wrong passwords, then 15 minutes without checking any (see signInRules)
  const rules = await signInRules('admin');
  const locked = await lockedForMs(rules);
  if (locked) redirect(`/admin/login?role=admin&error=throttled&wait=${minutesLeft(locked)}`);
  if (!(await captchaPasses(formData, 'admin-login'))) redirect('/admin/login?role=admin&error=captcha');
  if (!checkCredentials(email, password)) {
    await recordFailure(rules);
    const nowLocked = await lockedForMs(rules);
    redirect(nowLocked ? `/admin/login?role=admin&error=throttled&wait=${minutesLeft(nowLocked)}` : '/admin/login?role=admin&error=1');
  }
  await clearFailures(rules);
  // Clear any leftover reception portal session from this browser so logging
  // out of the admin account later doesn't fall back into that session.
  await destroyPortalSession();
  (await cookies()).set(SESSION_COOKIE_NAME, createSessionToken(), {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: SESSION_TTL_MS / 1000,
  });
  redirect('/admin');
}

export async function logout(): Promise<void> {
  // Clears both the legacy admin cookie and a secretary's DB-backed portal
  // session — whichever one is actually in use, the other is a no-op.
  await endAdminSession();
  await destroyPortalSession();
  redirect('/admin/login');
}

// ---------------------------------------------------------------------------
// Shared helpers
// ---------------------------------------------------------------------------

async function saveUploadedImage(file: File, folder: UploadFolder): Promise<string> {
  if (!file || file.size === 0) throw new Error('No file provided');
  if (!file.type.startsWith('image/')) throw new Error('File must be an image');

  const ext = path.extname(file.name).toLowerCase().replace(/[^a-z0-9.]/g, '').slice(0, 10) || '.jpg';
  const safeBase = path
    .basename(file.name, path.extname(file.name))
    .replace(/[^a-zA-Z0-9-_]+/g, '-')
    .slice(0, 40);
  const filename = `${Date.now()}-${safeBase}${ext}`;

  return saveUpload(folder, filename, Buffer.from(await file.arrayBuffer()));
}

const COMBINING_MARKS = new RegExp('[\\u0300-\\u036f]', 'g');

function slugify(input: string): string {
  return (input
    .toLowerCase()
    .normalize('NFD')
    .replace(COMBINING_MARKS, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60) || 'item');
}

function uniqueSlug(base: string, taken: string[]): string {
  if (!taken.includes(base)) return base;
  let i = 2;
  while (taken.includes(`${base}-${i}`)) i++;
  return `${base}-${i}`;
}

// ---------------------------------------------------------------------------
// Sponsors
// ---------------------------------------------------------------------------

export async function addSponsor(formData: FormData): Promise<void> {
  await requireAdminOnly();
  const file = formData.get('logo') as File | null;
  if (!file) redirect('/admin/sponsors?error=1');

  const src = await saveUploadedImage(file, 'partners');
  const content = (await readContent());
  content.sponsors.push(src);
  await writeContent(content);
  revalidatePublicContent();
  redirect('/admin/sponsors?saved=1');
}

export async function deleteSponsor(src: string): Promise<void> {
  await requireAdminOnly();
  const content = (await readContent());
  content.sponsors = content.sponsors.filter((s) => s !== src);
  await writeContent(content);
  revalidatePublicContent();
  redirect('/admin/sponsors?saved=1');
}

// ---------------------------------------------------------------------------
// Stats
// ---------------------------------------------------------------------------

export async function updateStats(formData: FormData): Promise<void> {
  await requireAdminOnly();
  const labelsEn = formData.getAll('label_en').map(String);
  const labelsFr = formData.getAll('label_fr').map(String);
  const values = formData.getAll('value').map((v) => Math.max(0, Math.round(Number(v)) || 0));

  const content = (await readContent());
  content.stats = labelsEn
    .map((en, i) => ({ label: { en: en.trim(), fr: (labelsFr[i] ?? '').trim() }, value: values[i] ?? 0 }))
    .filter((s) => s.label.en.length > 0);
  await writeContent(content);
  revalidatePublicContent();
  redirect('/admin/stats?saved=1');
}

// ---------------------------------------------------------------------------
// Contact
// ---------------------------------------------------------------------------

export async function updateContact(formData: FormData): Promise<void> {
  await requireAdminOnly();
  const field = (name: string) => String(formData.get(name) ?? '').trim();

  const localized = (name: string) => ({ en: field(`${name}En`), fr: field(`${name}Fr`) });

  const content = (await readContent());
  content.contact = {
    email: { value: field('email_value'), href: field('email_href') },
    phone: { value: field('phone_value'), href: field('phone_href') },
    location: { value: field('location_value'), href: field('location_href') },
    address: {
      street: field('address_street'),
      city: field('address_city'),
      postalCode: field('address_postalCode'),
      country: field('address_country').toUpperCase(),
    },
    // Both times needed for a day to count as open
    hours: content.contact.hours.map((_, i) => {
      const opens = field(`hours${i}_opens`);
      const closes = field(`hours${i}_closes`);
      return opens && closes ? { opens, closes } : { opens: '', closes: '' };
    }),
    mapsEmbedSrc: field('mapsEmbedSrc'),
    whatsapp: field('whatsapp'),
    heading: localized('heading'),
    headingAccent: localized('headingAccent'),
    intro: localized('intro'),
    highlights: content.contact.highlights.map((_, i) => localized(`highlight${i}`)),
    cardTitle: localized('cardTitle'),
    cardText: localized('cardText'),
  };
  content.footer = { tagline: localized('footerTagline') };
  content.analytics = { gaMeasurementId: normalizeGaId(field('gaMeasurementId')) };
  await writeContent(content);
  revalidatePublicContent();
  redirect('/admin/contact?saved=1');
}

// ---------------------------------------------------------------------------
// Palmarès page
// ---------------------------------------------------------------------------

// The form numbers each list's rows (c0_, c1_, ... for competitions) and
// always adds one empty row to fill in. A row left without a title is dropped.
export async function updatePalmares(formData: FormData): Promise<void> {
  await requireAdminOnly();
  const field = (name: string) => String(formData.get(name) ?? '').trim();
  const loc = (name: string) => localizedField(formData, name);
  const count = (name: string) => Math.max(0, Math.min(100, Number(formData.get(name)) || 0));
  const hasText = (value: LocalizedString) => Boolean(value.en || value.fr);

  // A newly picked file wins, then the "remove" box, then the current image
  async function image(prefix: string): Promise<string> {
    const file = formData.get(`${prefix}_image`) as File | null;
    if (file && file.size > 0) return saveUploadedImage(file, 'ach');
    if (formData.get(`${prefix}_imageRemove`) === 'on') return '';
    return field(`${prefix}_imageExisting`);
  }

  // Two textareas, one line each, paired by line number
  function lines(name: string): LocalizedString[] {
    const split = (lang: 'en' | 'fr') =>
      field(`${name}_${lang}`)
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean);
    const en = split('en');
    const fr = split('fr');
    return Array.from({ length: Math.max(en.length, fr.length) }, (_, i) => ({ en: en[i] ?? fr[i], fr: fr[i] ?? en[i] }));
  }

  const competitions: PalmaresCompetition[] = [];
  for (let i = 0; i < count('competitionCount'); i++) {
    const title = loc(`c${i}_title`);
    if (!hasText(title)) continue;
    competitions.push({
      title,
      intro: loc(`c${i}_intro`),
      awards: lines(`c${i}_awards`),
      image: await image(`c${i}`),
      imageAlt: loc(`c${i}_imageAlt`),
    });
  }

  const videos: PalmaresVideo[] = [];
  for (let i = 0; i < count('videoCount'); i++) {
    const title = loc(`v${i}_title`);
    if (!hasText(title)) continue;
    videos.push({
      title,
      highlight: loc(`v${i}_highlight`),
      description: loc(`v${i}_description`),
      url: field(`v${i}_url`),
      image: await image(`v${i}`),
    });
  }

  const media: PalmaresMediaItem[] = [];
  for (let i = 0; i < count('mediaCount'); i++) {
    const name = loc(`m${i}_name`);
    if (!hasText(name)) continue;
    media.push({
      name,
      badge: loc(`m${i}_badge`),
      description: loc(`m${i}_description`),
      url: field(`m${i}_url`),
      image: await image(`m${i}`),
      logo: formData.get(`m${i}_logo`) === 'on',
    });
  }

  const stats: PalmaresContent['stats'] = [];
  for (let i = 0; i < count('statCount'); i++) {
    const label = loc(`s${i}_label`);
    if (!hasText(label)) continue;
    stats.push({ value: Math.max(0, Math.round(Number(formData.get(`s${i}_value`)) || 0)), label });
  }

  const photos: PalmaresPhoto[] = [];
  for (let i = 0; i < count('photoCount'); i++) {
    const src = field(`p${i}_src`);
    if (!src || formData.get(`p${i}_remove`) === 'on') continue;
    photos.push({ src, alt: loc(`p${i}_alt`) });
  }
  for (const file of formData.getAll('newPhotos')) {
    if (file instanceof File && file.size > 0) {
      photos.push({ src: await saveUploadedImage(file, 'ach'), alt: { en: '', fr: '' } });
    }
  }

  // A slot left empty closes up
  const heroPhotos: string[] = [];
  for (let i = 0; i < PALMARES_HERO_PHOTO_SLOTS; i++) {
    const src = await image(`h${i}`);
    if (src) heroPhotos.push(src);
  }

  const content = await readContent();
  content.palmares = {
    seoTitle: loc('seoTitle'),
    seoDescription: loc('seoDescription'),
    heading: loc('heading'),
    intro: loc('intro'),
    heroPhotos,
    heroCaptionTitle: loc('heroCaptionTitle'),
    heroCaptionText: loc('heroCaptionText'),
    awardsEyebrow: loc('awardsEyebrow'),
    awardsHeading: loc('awardsHeading'),
    awardsIntro: loc('awardsIntro'),
    competitions,
    videosHeading: loc('videosHeading'),
    videos,
    mediaHeading: loc('mediaHeading'),
    mediaIntro: loc('mediaIntro'),
    media,
    statsHeading: loc('statsHeading'),
    stats,
    photos,
  };
  await writeContent(content);
  revalidatePublicContent();
  redirect('/admin/palmares?saved=1');
}

// ---------------------------------------------------------------------------
// Events page
// ---------------------------------------------------------------------------

const EVENT_VIDEO_TYPES: Record<string, string> = { 'video/mp4': '.mp4', 'video/webm': '.webm' };

// Same row numbering as updatePalmares (e0_, e1_, ... for stories, plus one
// empty row to add). A story left without a title is dropped.
export async function updateEvents(formData: FormData): Promise<void> {
  await requireAdminOnly();
  const field = (name: string) => String(formData.get(name) ?? '').trim();
  const loc = (name: string) => localizedField(formData, name);
  const count = (name: string) => Math.max(0, Math.min(100, Number(formData.get(name)) || 0));
  const hasText = (value: LocalizedString) => Boolean(value.en || value.fr);
  // Paragraph breaks matter in a story body, so only normalise the line ends
  const longLoc = (name: string): LocalizedString => ({
    en: String(formData.get(`${name}_en`) ?? '').replace(/\r\n/g, '\n').trim(),
    fr: String(formData.get(`${name}_fr`) ?? '').replace(/\r\n/g, '\n').trim(),
  });

  // A newly picked file wins, then the "remove" box, then the current one
  async function image(prefix: string, key: string): Promise<string> {
    const file = formData.get(`${prefix}_${key}`) as File | null;
    if (file && file.size > 0) return saveUploadedImage(file, 'events');
    if (formData.get(`${prefix}_${key}Remove`) === 'on') return '';
    return field(`${prefix}_${key}Existing`);
  }

  async function video(prefix: string): Promise<string> {
    const file = formData.get(`${prefix}_videoFile`) as File | null;
    if (file && file.size > 0) {
      const ext = EVENT_VIDEO_TYPES[file.type];
      if (!ext) redirect('/admin/events?error=type');
      return saveUpload('events', `${Date.now()}-video${ext}`, Buffer.from(await file.arrayBuffer()));
    }
    if (formData.get(`${prefix}_videoFileRemove`) === 'on') return '';
    return field(`${prefix}_videoFileExisting`);
  }

  // Two textareas, one line each, paired by line number
  function lines(name: string): LocalizedString[] {
    const split = (lang: 'en' | 'fr') =>
      field(`${name}_${lang}`)
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean);
    const en = split('en');
    const fr = split('fr');
    return Array.from({ length: Math.max(en.length, fr.length) }, (_, i) => ({ en: en[i] ?? fr[i], fr: fr[i] ?? en[i] }));
  }

  const heroImages: string[] = [];
  for (let i = 0; i < count('heroImageCount'); i++) {
    const src = field(`hi${i}_src`);
    if (src && formData.get(`hi${i}_remove`) !== 'on') heroImages.push(src);
  }
  for (const file of formData.getAll('newHeroImages')) {
    if (file instanceof File && file.size > 0) heroImages.push(await saveUploadedImage(file, 'events'));
  }

  const takenIds: string[] = [];
  const events: EventEntry[] = [];
  for (let i = 0; i < count('eventCount'); i++) {
    const title = loc(`e${i}_title`);
    if (!hasText(title)) continue;
    const id = uniqueSlug(field(`e${i}_id`) || slugify(title.en || title.fr), takenIds);
    takenIds.push(id);
    events.push({
      id,
      kicker: loc(`e${i}_kicker`),
      title,
      date: loc(`e${i}_date`),
      standfirst: loc(`e${i}_standfirst`),
      body: longLoc(`e${i}_body`),
      speakers: lines(`e${i}_speakers`),
      facebookUrl: field(`e${i}_facebookUrl`),
      videoFile: await video(`e${i}`),
      poster: await image(`e${i}`, 'poster'),
      portrait: formData.get(`e${i}_portrait`) === 'on',
      postUrl: field(`e${i}_postUrl`),
    });
  }

  const content = await readContent();
  content.events = {
    seoTitle: loc('seoTitle'),
    seoDescription: loc('seoDescription'),
    mastheadTitle: loc('mastheadTitle'),
    mastheadTagline: loc('mastheadTagline'),
    intro: loc('intro'),
    heroImages,
    upcoming: {
      eyebrow: loc('up_eyebrow'),
      title: loc('up_title'),
      tagline: loc('up_tagline'),
      text: longLoc('up_text'),
      dateLabel: loc('up_dateLabel'),
      image: await image('up', 'image'),
      imageAlt: loc('up_imageAlt'),
      facebookUrl: field('up_facebookUrl'),
      videoFile: await video('up'),
      poster: await image('up', 'poster'),
      portrait: formData.get('up_portrait') === 'on',
    },
    events,
  };
  await writeContent(content);
  revalidatePublicContent();
  redirect('/admin/events?saved=1');
}

// ---------------------------------------------------------------------------
// FAQ
// ---------------------------------------------------------------------------

export async function updateFaq(formData: FormData): Promise<void> {
  await requireAdminOnly();
  const field = (name: string) => String(formData.get(name) ?? '').trim();
  const localized = (name: string) => ({ en: field(`${name}En`), fr: field(`${name}Fr`) });
  // Text typed in one language only shows in both, so no visitor sees a blank
  const bothLanguages = ({ en, fr }: LocalizedString) => ({ en: en || fr, fr: fr || en });

  const content = (await readContent());
  // One row per saved question, plus the blank "new question" row at the end.
  // Rows ticked for removal and rows without a question are dropped.
  const items = [];
  for (let i = 0; i <= content.faq.items.length; i++) {
    const question = bothLanguages(localized(`item${i}Question`));
    if (!question.en || formData.get(`item${i}Remove`) === 'on') continue;
    items.push({
      question,
      answer: bothLanguages(localized(`item${i}Answer`)),
      showPreinscriptionButton: formData.get(`item${i}Button`) === 'on',
    });
  }
  content.faq = { heading: localized('heading'), headingAccent: localized('headingAccent'), items };
  await writeContent(content);
  revalidatePublicContent();
  redirect('/admin/faq?saved=1');
}

// ---------------------------------------------------------------------------
// Social links
// ---------------------------------------------------------------------------

export async function updateSocials(formData: FormData): Promise<void> {
  await requireAdminOnly();
  const labels = formData.getAll('label').map(String);
  const hrefs = formData.getAll('href').map(String);

  const content = (await readContent());
  content.socials = labels
    .map((label, i) => ({ label: label.trim(), href: (hrefs[i] ?? '').trim() }))
    .filter((s) => s.label.length > 0 && s.href.length > 0);
  await writeContent(content);
  revalidatePublicContent();
  redirect('/admin/socials?saved=1');
}

// ---------------------------------------------------------------------------
// Hero video
// ---------------------------------------------------------------------------

const HERO_VIDEO_TYPES: Record<string, string> = { 'video/mp4': '.mp4', 'video/webm': '.webm' };

export async function updateHeroText(formData: FormData): Promise<void> {
  await requireAdminOnly();
  const field = (name: string) => String(formData.get(name) ?? '').replace(/\r\n/g, '\n').trim();
  const content = (await readContent());
  content.heroText = {
    headline: { en: field('headlineEn'), fr: field('headlineFr') },
    lead: { en: field('leadEn'), fr: field('leadFr') },
  };
  await writeContent(content);
  revalidatePublicContent();
  redirect('/admin/hero?saved=1');
}

export async function updatePrograms(formData: FormData): Promise<void> {
  await requireAdminOnly();
  const field = (name: string) => String(formData.get(name) ?? '').trim();
  const localized = (name: string) => ({ en: field(`${name}En`), fr: field(`${name}Fr`) });
  const content = (await readContent());
  for (const key of PROGRAM_KEYS) {
    // The photo is kept unless a new one was picked
    const photo = formData.get(`${key}Image`) as File | null;
    const image = photo && photo.size > 0 ? await saveUploadedImage(photo, 'programs') : content.programs[key].image;
    content.programs[key] = {
      title: localized(`${key}Title`),
      subtitle: localized(`${key}Subtitle`),
      body: localized(`${key}Body`),
      badge: localized(`${key}Badge`),
      detailsLabel: localized(`${key}DetailsLabel`),
      details: localized(`${key}Details`),
      image,
    };
  }
  await writeContent(content);
  revalidatePublicContent();
  redirect('/admin/programs?saved=1');
}

export async function updateMethod(formData: FormData): Promise<void> {
  await requireAdminOnly();
  const field = (name: string) => String(formData.get(name) ?? '').trim();
  const localized = (name: string) => ({ en: field(`${name}En`), fr: field(`${name}Fr`) });
  const content = (await readContent());
  content.method = {
    heading: localized('heading'),
    intro: localized('intro'),
    steps: content.method.steps.map((_, i) => ({
      title: localized(`step${i}Title`),
      body: localized(`step${i}Body`),
    })),
  };
  await writeContent(content);
  revalidatePublicContent();
  redirect('/admin/method?saved=1');
}

// The story on the Courses page. Every field is optional: an empty point
// title hides that point, an empty heading hides that line.
export async function updateCoursesStory(formData: FormData): Promise<void> {
  await requireAdminOnly();
  const field = (name: string) => String(formData.get(name) ?? '').trim().slice(0, 600);
  const localized = (name: string) => ({ en: field(`${name}En`), fr: field(`${name}Fr`) });
  const content = await readContent();
  const story = content.coursesStory;
  const points = (key: 'problems' | 'answers' | 'visions') =>
    story[key].map((_, i) => ({ title: localized(`${key}${i}Title`), body: localized(`${key}${i}Body`) }));
  // The problem's photo: a new upload replaces it, else it stays
  const imageFile = formData.get('problemImage');
  let problemImage = story.problemImage;
  if (imageFile instanceof File && imageFile.size > 0) {
    if (!imageFile.type.startsWith('image/')) redirect('/admin/courses-story?error=image');
    problemImage = await saveUploadedImage(imageFile, 'courses');
  }
  content.coursesStory = {
    ...(Object.fromEntries(COURSES_STORY_TEXT_KEYS.map((key) => [key, localized(key)])) as Pick<
      CoursesStoryContent,
      CoursesStoryTextKey
    >),
    problems: points('problems'),
    answers: points('answers'),
    visions: points('visions'),
    problemImage,
    problemTags: story.problemTags.map((_, i) => localized(`problemTag${i}`)),
  };
  await writeContent(content);
  revalidatePublicContent();
  redirect('/admin/courses-story?saved=1');
}

// The texts every one-page age group shares (Age groups > Shared page texts)
// The texts every one-page age group shares, from fields named
// <key>En / <key>Fr and payPlan<i>Title / payPlan<i>Text
function readStationTexts(formData: FormData, current: StationPageContent): StationPageContent {
  const field = (name: string) => String(formData.get(name) ?? '').trim().slice(0, 600);
  const localized = (name: string) => ({ en: field(`${name}En`), fr: field(`${name}Fr`) });
  return {
    ...(Object.fromEntries(STATION_PAGE_TEXT_KEYS.map((key) => [key, localized(key)])) as Pick<
      StationPageContent,
      StationPageTextKey
    >),
    payPlans: current.payPlans.map((_, i) => ({
      title: localized(`payPlan${i}Title`),
      text: localized(`payPlan${i}Text`),
    })),
  };
}

// The station page editor (/admin/courses/station/<age group>): the age
// group's own texts, colour and coach video, and the texts every one-page
// age group shares, saved together
export async function saveStationEditor(formData: FormData): Promise<void> {
  await requireAdminOnly();
  const slug = String(formData.get('ageGroupSlug') ?? '').trim();
  const back = `/admin/courses/station/${encodeURIComponent(slug)}`;
  const content = await readContent();
  const idx = content.ageGroups.findIndex((g) => g.slug === slug);
  if (idx < 0) redirect('/admin/courses');
  const group = content.ageGroups[idx];

  const video = resolveCourseVideoFields({
    videoFile: String(formData.get('videoFile') ?? ''),
    videoPoster: String(formData.get('videoPoster') ?? ''),
    videoPortrait: '',
    videoUrl: '',
  });
  if (!video.ok) redirect(`${back}?error=1`);
  const { videoFile, videoPoster } = video.value;
  // A video the page didn't have before must really be on disk: a form left
  // open in another tab could still carry a video replaced (and deleted) since
  const missing = (url: string | undefined, old: string | undefined) => Boolean(url && url !== old && !uploadExists(url));
  if (missing(videoFile, group.page.videoFile) || missing(videoPoster, group.page.videoPoster)) redirect(`${back}?error=1`);

  const rawColor = String(formData.get('color') ?? '').trim();
  const previousPage = group.page;
  const page = {
    heading: localizedField(formData, 'pageHeading'),
    intro: localizedField(formData, 'pageIntro'),
    videoTitle: localizedField(formData, 'pageVideoTitle'),
    videoSubtitle: localizedField(formData, 'pageVideoSubtitle'),
    videoFile,
    videoPoster,
  };
  content.ageGroups[idx] = { ...group, color: /^#[0-9a-f]{6}$/i.test(rawColor) ? rawColor : group.color, page };
  content.stationPage = readStationTexts(formData, content.stationPage);

  await writeContent(content);
  deleteReplacedVideo(previousPage, page, content);
  revalidatePublicContent();
  redirect(`${back}?saved=1`);
}

export async function updateAbout(formData: FormData): Promise<void> {
  await requireAdminOnly();
  const field = (name: string) => String(formData.get(name) ?? '').trim();
  const localized = (name: string) => ({ en: field(`${name}En`), fr: field(`${name}Fr`) });
  const content = (await readContent());
  // The photos left unticked stay in their order, new uploads go at the end;
  // removing every photo keeps the current ones, as the gallery needs one
  const removed = new Set(formData.getAll('removeImage').map(String));
  const images = content.about.images.filter((src) => !removed.has(src));
  for (const photo of formData.getAll('newImages') as File[]) {
    if (photo && photo.size > 0) images.push(await saveUploadedImage(photo, 'about'));
  }
  content.about = {
    images: images.length ? images : content.about.images,
    eyebrow: localized('eyebrow'),
    heading: localized('heading'),
    story: localized('story'),
    closing: localized('closing'),
    facts: content.about.facts.map((_, i) => ({
      value: localized(`fact${i}Value`),
      label: localized(`fact${i}Label`),
    })),
  };
  await writeContent(content);
  revalidatePublicContent();
  redirect('/admin/about?saved=1');
}

// Either file may be left empty to keep the current one
export async function updateHeroVideo(formData: FormData): Promise<void> {
  await requireAdminOnly();
  const video = formData.get('video') as File | null;
  const poster = formData.get('poster') as File | null;
  const hasVideo = Boolean(video && video.size > 0);
  const hasPoster = Boolean(poster && poster.size > 0);
  if (!hasVideo && !hasPoster) redirect('/admin/hero?error=empty');
  if (hasVideo && !HERO_VIDEO_TYPES[video!.type]) redirect('/admin/hero?error=type');

  const content = (await readContent());
  if (hasVideo) {
    const filename = `${Date.now()}-hero${HERO_VIDEO_TYPES[video!.type]}`;
    content.heroVideo.src = saveUpload('hero', filename, Buffer.from(await video!.arrayBuffer()));
  }
  if (hasPoster) content.heroVideo.poster = await saveUploadedImage(poster!, 'hero');
  await writeContent(content);
  revalidatePublicContent();
  redirect('/admin/hero?saved=1');
}

// ---------------------------------------------------------------------------
// Achievements gallery
// ---------------------------------------------------------------------------

export async function addAchievementImage(formData: FormData): Promise<void> {
  await requireAdminOnly();
  const file = formData.get('image') as File | null;
  if (!file) redirect('/admin/achievements?error=1');

  const src = await saveUploadedImage(file, 'ach');
  const content = (await readContent());
  content.achievementsImages.push(src);
  await writeContent(content);
  revalidatePublicContent();
  redirect('/admin/achievements?saved=1');
}

export async function deleteAchievementImage(src: string): Promise<void> {
  await requireAdminOnly();
  const content = (await readContent());
  content.achievementsImages = content.achievementsImages.filter((s) => s !== src);
  await writeContent(content);
  revalidatePublicContent();
  redirect('/admin/achievements?saved=1');
}

// ---------------------------------------------------------------------------
// News — announcements shown on the parent-portal dashboard
// ---------------------------------------------------------------------------

export async function addNews(formData: FormData): Promise<void> {
  await requireAdminOnly();
  const title = String(formData.get('title') ?? '').trim();
  const body = String(formData.get('body') ?? '').trim();
  if (!title || !body) redirect('/admin/news?error=1');

  const targetAgeGroups = formData.getAll('targetAgeGroups').map(String);
  const targetCourses = formData.getAll('targetCourses').map(String);

  const content = (await readContent());
  content.news.unshift({
    id: crypto.randomUUID(),
    title,
    body,
    createdAt: new Date().toISOString(),
    targetAgeGroups,
    targetCourses,
  });
  await writeContent(content);
  revalidatePublicContent();
  redirect('/admin/news?saved=1');
}

export async function deleteNews(id: string): Promise<void> {
  await requireAdminOnly();
  const content = (await readContent());
  content.news = content.news.filter((n) => n.id !== id);
  await writeContent(content);
  revalidatePublicContent();
  redirect('/admin/news?saved=1');
}

// ---------------------------------------------------------------------------
// Calendar events — admin-pinned dates shown on the parent-portal schedule
// ---------------------------------------------------------------------------

export async function addCalendarEvent(formData: FormData): Promise<void> {
  await requireAdmin();
  const label = String(formData.get('label') ?? '').trim();
  const date = String(formData.get('date') ?? '').trim();
  const color = String(formData.get('color') ?? '').trim() || '#3d7fff';
  if (!label || !date) redirect('/admin/calendar?error=1');

  const targetAgeGroups = formData.getAll('targetAgeGroups').map(String);
  const targetCourses = formData.getAll('targetCourses').map(String);

  const content = (await readContent());
  content.calendarEvents.unshift({
    id: crypto.randomUUID(),
    label,
    date,
    color,
    createdAt: new Date().toISOString(),
    targetAgeGroups,
    targetCourses,
  });
  await writeContent(content);
  revalidatePublicContent();
  redirect('/admin/calendar?saved=1');
}

export async function deleteCalendarEvent(id: string): Promise<void> {
  await requireAdmin();
  const content = (await readContent());
  content.calendarEvents = content.calendarEvents.filter((e) => e.id !== id);
  await writeContent(content);
  revalidatePublicContent();
  redirect('/admin/calendar?saved=1');
}

// ---------------------------------------------------------------------------
// Timeline
// ---------------------------------------------------------------------------

export async function upsertTimelineEntry(formData: FormData): Promise<void> {
  await requireAdminOnly();
  const indexRaw = String(formData.get('index') ?? '-1');
  const index = Number.isFinite(Number(indexRaw)) ? Number(indexRaw) : -1;

  const facebookUrl = String(formData.get('facebookUrl') ?? '').trim();
  const entry: TimelineEntry = {
    date: localizedField(formData, 'date'),
    title: localizedField(formData, 'title'),
    logo: formData.get('logo') === 'on',
    summary: localizedField(formData, 'summary'),
    facebookUrl: facebookUrl || undefined,
  };

  const content = (await readContent());
  if (index >= 0 && index < content.timeline.length) {
    content.timeline[index] = entry;
  } else {
    content.timeline.push(entry);
  }
  await writeContent(content);
  revalidatePublicContent();
  redirect('/admin/timeline?saved=1');
}

export async function updateTimelineIntro(formData: FormData): Promise<void> {
  await requireAdminOnly();
  const field = (name: string) => String(formData.get(name) ?? '').trim();
  const localized = (name: string) => ({ en: field(`${name}En`), fr: field(`${name}Fr`) });
  const content = (await readContent());
  content.timelineIntro = { heading: localized('heading'), intro: localized('intro') };
  await writeContent(content);
  revalidatePublicContent();
  redirect('/admin/timeline?saved=1');
}

export async function deleteTimelineEntry(index: number): Promise<void> {
  await requireAdminOnly();
  const content = (await readContent());
  content.timeline.splice(index, 1);
  await writeContent(content);
  revalidatePublicContent();
  redirect('/admin/timeline?saved=1');
}

// `order` is the current entries' original indices in their new order, e.g.
// [2, 0, 1] to move the third entry to the front. Called directly from a
// client component's drag-and-drop handler, not a <form>, so it revalidates
// instead of redirecting — a redirect would fight the client's own state.
export async function reorderTimeline(order: number[]): Promise<void> {
  await requireAdminOnly();
  const content = (await readContent());
  const reordered = order.map((i) => content.timeline[i]).filter((entry): entry is TimelineEntry => Boolean(entry));
  if (reordered.length !== content.timeline.length) return;
  content.timeline = reordered;
  await writeContent(content);
  revalidatePublicContent();
  revalidatePath('/admin/timeline');
}

// ---------------------------------------------------------------------------
// Courses
// ---------------------------------------------------------------------------

// A course video, already compressed by the admin's browser, and its poster.
// Returns the two URLs for the course form's hidden fields; the course itself
// changes only when the form is saved.
export async function uploadCourseVideo(
  formData: FormData,
): Promise<{ ok: true; videoFile: string; videoPoster: string } | { ok: false; error: string }> {
  await requireAdminOnly();
  const video = formData.get('video');
  const poster = formData.get('poster');
  if (!(video instanceof File) || video.type !== 'video/mp4' || video.size === 0 || video.size > SERVER_MAX_VIDEO_BYTES) {
    return { ok: false, error: 'Upload failed: the video must be an MP4 under 10 MB.' };
  }
  if (!(poster instanceof File) || poster.type !== 'image/jpeg' || poster.size === 0 || poster.size > SERVER_MAX_POSTER_BYTES) {
    return { ok: false, error: 'Upload failed: the poster must be a JPEG under 1 MB.' };
  }
  const stamp = Date.now();
  const videoFile = saveUpload('courses', `${stamp}-video.mp4`, Buffer.from(await video.arrayBuffer()));
  const videoPoster = saveUpload('courses', `${stamp}-poster.jpg`, Buffer.from(await poster.arrayBuffer()));
  return { ok: true, videoFile, videoPoster };
}

type VideoFiles = { videoFile?: string; videoPoster?: string };

// Everything that can point at an uploaded video: the courses and the age
// groups' pages, as saved
function videoUsers(content: SiteContent): VideoFiles[] {
  return [...content.courses, ...content.ageGroups.map((g) => g.page)];
}

// Deletes old video files, unless a course or an age group page (in the
// content as saved) still points at them
function deleteReplacedVideo(before: VideoFiles | undefined, after: VideoFiles, content: SiteContent) {
  for (const url of unusedVideoFiles(before, after, videoUsers(content))) deleteUpload(url);
}

export async function upsertCourse(formData: FormData): Promise<void> {
  await requireAdminOnly();
  const existingSlug = String(formData.get('existingSlug') ?? '').trim();
  const title = localizedField(formData, 'title');
  const description = localizedField(formData, 'description');
  const category = localizedField(formData, 'category');
  const summary = localizedField(formData, 'summary');
  const sessions = Math.max(0, Math.round(Number(formData.get('sessions')) || 0));
  const ageGroupSlug = String(formData.get('ageGroupSlug') ?? '').trim();
  const color = String(formData.get('color') ?? '#3d7fff').trim();
  const icon = String(formData.get('icon') ?? 'Bot').trim();
  // Uploaded video or YouTube link, never both (an uploaded video wins)
  const video = resolveCourseVideoFields({
    videoFile: String(formData.get('videoFile') ?? ''),
    videoPoster: String(formData.get('videoPoster') ?? ''),
    videoPortrait: String(formData.get('videoPortrait') ?? ''),
    videoUrl: String(formData.get('videoUrl') ?? ''),
  });
  const imageFile = formData.get('image') as File | null;
  // Empty = use the standard session length from the Pricing page
  const sessionHoursValue = Number(formData.get('sessionHours'));
  const sessionHours = sessionHoursValue > 0 ? sessionHoursValue : undefined;
  const tagline = localizedField(formData, 'tagline');
  const outcome = localizedField(formData, 'outcome');
  const highlights = [0, 1, 2]
    .map((i) => ({
      icon: String(formData.get(`highlight${i}_icon`) ?? 'Lightbulb'),
      title: localizedField(formData, `highlight${i}_title`),
      text: localizedField(formData, `highlight${i}_text`),
    }))
    .filter((h) => h.title.en || h.title.fr);
  // Two textareas, one skill per line, paired by line number
  const skillLines = (lang: 'en' | 'fr') =>
    String(formData.get(`skills_${lang}`) ?? '')
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean);
  const skillsEn = skillLines('en');
  const skillsFr = skillLines('fr');
  const skills = Array.from({ length: Math.max(skillsEn.length, skillsFr.length) }, (_, i) => ({
    en: skillsEn[i] ?? skillsFr[i],
    fr: skillsFr[i] ?? skillsEn[i],
  }));
  const tools = String(formData.get('tools') ?? '')
    .split(',')
    .map((t) => t.trim())
    .filter(Boolean);
  const summer = String(formData.get('summer') ?? '') === 'on';
  const seoTitle = localizedField(formData, 'seoTitle');
  const seoDescription = localizedField(formData, 'seoDescription');

  // Back to the course editor, the new course's own once it exists
  const editorPath = (slug: string) => `/admin/courses/${encodeURIComponent(slug || 'new')}`;
  if (!title.en || !ageGroupSlug || !video.ok) redirect(`${editorPath(existingSlug)}?error=1`);
  const videoFields = video.value;

  const content = (await readContent());
  const otherSlugs = content.courses.filter((c) => c.slug !== existingSlug).map((c) => c.slug);

  // A video the course didn't have before must really be on disk: a form left
  // open in another tab could still carry a video that was replaced (and
  // deleted) since
  const stored = existingSlug ? content.courses.find((c) => c.slug === existingSlug) : undefined;
  const missing = (url: string | undefined, old: string | undefined) => Boolean(url && url !== old && !uploadExists(url));
  if (missing(videoFields.videoFile, stored?.videoFile) || missing(videoFields.videoPoster, stored?.videoPoster)) {
    redirect(`${editorPath(existingSlug)}?error=1`);
  }

  let slug: string;
  let wasSummer = false;
  let previousVideo: { videoFile?: string; videoPoster?: string } | undefined;
  if (existingSlug) {
    slug = existingSlug;
    const idx = content.courses.findIndex((c) => c.slug === existingSlug);
    if (idx >= 0) {
      wasSummer = Boolean(content.courses[idx].summer);
      previousVideo = { videoFile: content.courses[idx].videoFile, videoPoster: content.courses[idx].videoPoster };
      const image = imageFile && imageFile.size > 0 ? await saveUploadedImage(imageFile, 'courses') : content.courses[idx].image;
      content.courses[idx] = {
        ...content.courses[idx],
        title,
        description,
        category,
        summary,
        sessions,
        sessionHours,
        tagline,
        highlights,
        outcome,
        skills,
        tools,
        seoTitle,
        seoDescription,
        ageGroupSlug,
        color,
        icon,
        ...videoFields,
        image,
        summer: summer || undefined,
      };
    }
  } else {
    slug = uniqueSlug(slugify(`${title.en}-${ageGroupSlug}`), otherSlugs);
    const image = imageFile && imageFile.size > 0 ? await saveUploadedImage(imageFile, 'courses') : undefined;
    // Pricing lives in PricingRule (age-group default or the course override
    // handled below) — this legacy field is kept only because CourseEntry
    // still requires it; nothing reads it anymore.
    content.courses.push({
      slug,
      title,
      description,
      category,
      summary,
      sessions,
      sessionHours,
      tagline,
      highlights,
      outcome,
      skills,
      tools,
      seoTitle,
      seoDescription,
      price: 0,
      ageGroupSlug,
      color,
      icon,
      ...videoFields,
      image,
      summer: summer || undefined,
    });
  }

  await writeContent(content);
  deleteReplacedVideo(previousVideo, videoFields, content);

  // Moving a course in or out of the summer school moves its groups too
  if (existingSlug && wasSummer !== summer) {
    const term = summer ? summerTerm(content.summerSchool) : DEFAULT_SESSION_TERM;
    const groups = await listDbCourseSessionsByCourse(slug);
    await Promise.all(groups.map((group) => updateDbCourseSession(group.id, { summer, term })));
  }

  // Pricing: either this course rides the age group's default rate (any
  // existing course-specific override is cleared), or it pins its own
  // monthly/quarterly/yearly amounts that win over that default (resolvePrice).
  // Summer courses always have their own monthly and full-season prices.
  const useDefaultPricing = !summer && String(formData.get('useDefaultPricing') ?? '') === 'on';
  await deleteDbPricingRulesByCourse(slug);
  if (!useDefaultPricing) {
    const currency = String(formData.get('pricingCurrency') ?? 'TND').trim() || 'TND';
    await Promise.all(
      (summer ? SUMMER_PLAN_TYPES : SCHOOL_YEAR_PLAN_TYPES).map((planType) => {
        const amount = Math.max(0, Number(formData.get(`amount_${planType}`)) || 0);
        return upsertDbPricingRule({ planType, courseSlug: slug, amount, currency });
      }),
    );
  }

  revalidatePublicContent();
  redirect(`${editorPath(slug)}?saved=1`);
}

export async function deleteCourse(slug: string): Promise<void> {
  await requireAdminOnly();
  const content = (await readContent());
  const removed = content.courses.find((c) => c.slug === slug);
  const summer = Boolean(removed?.summer);
  content.courses = content.courses.filter((c) => c.slug !== slug);
  await writeContent(content);
  deleteReplacedVideo(removed, {}, content);
  await deleteDbPricingRulesByCourse(slug);
  revalidatePublicContent();
  redirect(summer ? '/admin/summer-school?saved=1' : '/admin/courses?saved=1');
}

// ---------------------------------------------------------------------------
// Age groups
// ---------------------------------------------------------------------------

export async function upsertAgeGroup(formData: FormData): Promise<void> {
  await requireAdminOnly();
  const existingSlug = String(formData.get('existingSlug') ?? '').trim();
  const label = localizedField(formData, 'label');
  const description = localizedField(formData, 'description');
  const stage = localizedField(formData, 'stage');
  const imageFile = formData.get('image') as File | null;
  const minAge = Number.parseInt(String(formData.get('minAge') ?? ''), 10);
  const maxAge = Number.parseInt(String(formData.get('maxAge') ?? ''), 10);
  // The page's texts, colour and video are edited in the station page editor
  const singlePage = formData.get('singlePage') === 'on';

  if (!label.en || Number.isNaN(minAge) || Number.isNaN(maxAge) || minAge > maxAge) redirect('/admin/age-groups?error=1');

  const content = (await readContent());
  const otherSlugs = content.ageGroups.filter((g) => g.slug !== existingSlug).map((g) => g.slug);

  if (existingSlug) {
    const idx = content.ageGroups.findIndex((g) => g.slug === existingSlug);
    if (idx >= 0) {
      const image = imageFile && imageFile.size > 0 ? await saveUploadedImage(imageFile, 'age') : content.ageGroups[idx].image;
      content.ageGroups[idx] = { ...content.ageGroups[idx], label, description, image, minAge, maxAge, stage, singlePage };
    }
  } else {
    const slug = uniqueSlug(slugify(label.en), otherSlugs);
    const image = imageFile && imageFile.size > 0 ? await saveUploadedImage(imageFile, 'age') : '';
    const page = { ...EMPTY_AGE_GROUP_PAGE, heading: { ...label }, intro: { ...description } };
    content.ageGroups.push({ slug, label, description, icon: 'Puzzle', image, minAge, maxAge, stage, color: '#3d7fff', singlePage, page });
  }

  await writeContent(content);
  revalidatePublicContent();
  redirect('/admin/age-groups?saved=1');
}

export async function deleteAgeGroup(slug: string): Promise<void> {
  await requireAdminOnly();
  const content = (await readContent());
  const removedCourses = content.courses.filter((c) => c.ageGroupSlug === slug);
  const removedCourseSlugs = removedCourses.map((c) => c.slug);
  const removedGroup = content.ageGroups.find((g) => g.slug === slug);
  content.ageGroups = content.ageGroups.filter((g) => g.slug !== slug);
  content.courses = content.courses.filter((c) => c.ageGroupSlug !== slug);
  await writeContent(content);
  for (const course of removedCourses) deleteReplacedVideo(course, {}, content);
  if (removedGroup) deleteReplacedVideo(removedGroup.page, {}, content);
  await Promise.all([
    deleteDbPricingRulesByAgeGroup(slug),
    ...removedCourseSlugs.map((cs) => deleteDbPricingRulesByCourse(cs)),
  ]);
  revalidatePublicContent();
  redirect('/admin/age-groups?saved=1');
}

// ---------------------------------------------------------------------------
// Contact messages
// ---------------------------------------------------------------------------

export async function markMessageRead(id: string, read: boolean): Promise<void> {
  await requireAdmin();
  await setMessageRead(id, read);
  revalidatePath('/admin/messages');
}

export async function deleteMessage(id: string): Promise<void> {
  await requireAdmin();
  await deleteMessageEntry(id);
  redirect('/admin/messages?saved=1');
}
