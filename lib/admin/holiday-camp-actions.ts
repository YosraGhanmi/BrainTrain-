'use server';

import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { requireAdminOnly } from '@/lib/admin/guard';
import { readContent, writeContent } from '@/lib/content/store';
import path from 'path';
import { CAMP_SEASONS, isCourseColor, isHexColor } from '@/lib/content/holiday-camp';
import { saveUpload } from '@/lib/uploads';
import type {
  HolidayCampCourse,
  HolidayCampOffer,
  HolidayCampSeason,
  HolidayCampWeek,
  LocalizedString,
} from '@/lib/content/types';

const PAGE = '/admin/holiday-camp';

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const TIME = /^\d{2}:\d{2}$/;

function field(formData: FormData, name: string): string {
  return String(formData.get(name) ?? '').trim();
}

function localizedField(formData: FormData, name: string): LocalizedString {
  return { fr: field(formData, `${name}_fr`), en: field(formData, `${name}_en`) };
}

// An image picked in a file field, saved under uploads/camp; null when none
async function uploadedImage(formData: FormData, name: string): Promise<string | null> {
  const file = formData.get(name);
  if (!(file instanceof File) || file.size === 0) return null;
  if (!file.type.startsWith('image/') || file.size > 8 * 1024 * 1024) redirect(`${PAGE}?error=image`);
  const ext = path.extname(file.name).toLowerCase().replace(/[^a-z0-9.]/g, '').slice(0, 10) || '.png';
  const base = path.basename(file.name, path.extname(file.name)).replace(/[^a-zA-Z0-9-_]+/g, '-').slice(0, 40);
  return saveUpload('camp', `${Date.now()}-${base}${ext}`, Buffer.from(await file.arrayBuffer()));
}

function revalidateCamp(): void {
  revalidatePath('/[locale]', 'layout');
  revalidatePath(PAGE);
}

export async function saveHolidayCamp(formData: FormData): Promise<void> {
  await requireAdminOnly();
  const content = await readContent();

  const seasonValue = field(formData, 'season');
  const season = (CAMP_SEASONS.find((s) => s.value === seasonValue)?.value ?? 'winter') as HolidayCampSeason;

  const weeks: HolidayCampWeek[] = [];
  const weekRows = Number(field(formData, 'weekRows')) || 0;
  for (let i = 0; i < Math.min(weekRows, 100); i++) {
    const startDate = field(formData, `week_${i}_start`);
    const endDate = field(formData, `week_${i}_end`);
    if (!startDate && !endDate) continue;
    if (!ISO_DATE.test(startDate) || !ISO_DATE.test(endDate) || endDate < startDate) redirect(`${PAGE}?error=week`);
    weeks.push({
      label: localizedField(formData, `week_${i}_label`),
      startDate,
      endDate,
      toBeConfirmed: field(formData, `week_${i}_tbc`) === 'on',
    });
  }


  // Courses: the existing rows plus one blank row to add a new one
  const courses: HolidayCampCourse[] = [];
  const courseRows = Number(field(formData, 'courseRows')) || 0;
  for (let i = 0; i < Math.min(courseRows, 100); i++) {
    const key = `course_${i}`;
    const title = localizedField(formData, `${key}_title`);
    if (field(formData, `${key}_delete`) === 'on' || (!title.fr && !title.en)) continue;
    const color = field(formData, `${key}_color`);
    const icon = (await uploadedImage(formData, `${key}_iconFile`)) ?? field(formData, `${key}_icon`);
    courses.push({
      id: field(formData, `${key}_id`) || `course-${Date.now().toString(36)}-${i}`,
      title: { fr: title.fr || title.en, en: title.en || title.fr },
      subtitle: localizedField(formData, `${key}_subtitle`),
      color: isCourseColor(color) ? color : 'blue',
      icon,
    });
  }

  // The price table: one row per course and age group. A row needs both; the
  // same pair twice keeps the first.
  const offers: HolidayCampOffer[] = [];
  const offerRows = Number(field(formData, 'offerRows')) || 0;
  for (let i = 0; i < Math.min(offerRows, 500); i++) {
    const key = `offer_${i}`;
    const courseId = field(formData, `${key}_course`);
    const ageGroupSlug = field(formData, `${key}_group`);
    if (field(formData, `${key}_delete`) === 'on' || !courseId || !ageGroupSlug) continue;
    if (!courses.some((c) => c.id === courseId) || !content.ageGroups.some((a) => a.slug === ageGroupSlug)) continue;
    if (offers.some((o) => o.courseId === courseId && o.ageGroupSlug === ageGroupSlug)) continue;
    const price = Number(field(formData, `${key}_price`) || 0);
    const startTime = field(formData, `${key}_start`);
    const endTime = field(formData, `${key}_end`);
    if (!Number.isFinite(price) || price < 0) redirect(`${PAGE}?error=price`);
    if (!TIME.test(startTime) || !TIME.test(endTime) || endTime <= startTime) redirect(`${PAGE}?error=hours`);
    offers.push({ courseId, ageGroupSlug, price, startTime, endTime });
  }

  const illustration =
    field(formData, 'removeIllustration') === 'on'
      ? ''
      : ((await uploadedImage(formData, 'illustrationFile')) ?? content.holidayCamp.illustration);

  const customColors = field(formData, 'customColors') === 'on';
  const background = field(formData, 'colorBackground');
  const highlight = field(formData, 'colorHighlight');

  content.holidayCamp = {
    ...content.holidayCamp,
    season,
    title: localizedField(formData, 'title'),
    popupMessage: localizedField(formData, 'popupMessage'),
    // Not on the admin page any more; kept for the page's search description
    intro: formData.has('intro_fr') ? localizedField(formData, 'intro') : content.holidayCamp.intro,
    illustration,
    weeks,
    courses,
    // Groups of age groups that no longer exist are kept, in case the age
    // group comes back; they are never shown
    offers,
    colors: {
      background: customColors && isHexColor(background) ? background : '',
      highlight: customColors && isHexColor(highlight) ? highlight : '',
    },
  };
  if (!content.holidayCamp.title.fr && !content.holidayCamp.title.en) redirect(`${PAGE}?error=title`);

  await writeContent(content);
  revalidateCamp();
  redirect(`${PAGE}?saved=1`);
}

export async function setHolidayCampOpen(enabled: boolean): Promise<void> {
  await requireAdminOnly();
  const content = await readContent();
  content.holidayCamp = { ...content.holidayCamp, enabled };
  await writeContent(content);
  revalidateCamp();
  redirect(`${PAGE}?saved=1`);
}
