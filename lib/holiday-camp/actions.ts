'use server';

import { randomUUID } from 'crypto';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { clientIp, takeAttempt, WINDOW } from '@/lib/auth/rate-limit';
import { captchaPasses } from '@/lib/captcha/turnstile';
import { createDbPreinscription, createDbPreinscriptionNotification } from '@/lib/db/preinscriptions';
import { readContent } from '@/lib/content/store';
import { campBundles, campIsOpen, formatCampWeek, pick } from '@/lib/content/holiday-camp';
import { isSchoolSystem } from '@/lib/preinscription/school-systems';
import type { AppLocale } from '@/i18n/routing';

function field(formData: FormData, name: string): string {
  return String(formData.get(name) ?? '').trim();
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// A request for the holiday camp: stored with the other pre-registrations,
// tagged with the camp, its age group and the week. Reception calls back.
export async function submitCampRegistration(formData: FormData): Promise<void> {
  const locale: AppLocale = field(formData, 'locale') === 'fr' ? 'fr' : 'en';
  const page = `/${locale}/stage`;
  const content = await readContent();
  const camp = content.holidayCamp;
  if (!campIsOpen(camp, content.ageGroups)) redirect(page);

  const childFullName = field(formData, 'childFullName');
  const childAge = Math.round(Number(field(formData, 'childAge')));
  const institution = field(formData, 'institution');
  const rawSchoolSystem = field(formData, 'schoolSystem');
  const schoolSystem = isSchoolSystem(rawSchoolSystem) ? rawSchoolSystem : null;
  const parentFullName = field(formData, 'parentFullName');
  const parentPhone = field(formData, 'parentPhone');
  const parentEmail = field(formData, 'parentEmail').toLowerCase();
  const parentPhone2 = field(formData, 'parentPhone2') || null;

  // Only an age group and a week the camp actually offers are recorded
  const entry = campBundles(camp, content.ageGroups).find((b) => b.ageGroup.slug === field(formData, 'ageGroup'));
  const weekIndex = Number(field(formData, 'week'));
  const week = Number.isInteger(weekIndex) ? camp.weeks[weekIndex] : undefined;
  const groupQuery = entry ? `&group=${encodeURIComponent(entry.ageGroup.slug)}` : '';

  const tooLong =
    childFullName.length > 120 ||
    institution.length > 160 ||
    parentFullName.length > 120 ||
    parentPhone.length > 30 ||
    parentEmail.length > 254 ||
    (parentPhone2?.length ?? 0) > 30;

  if (
    tooLong ||
    !entry ||
    !week ||
    !childFullName ||
    !Number.isFinite(childAge) ||
    childAge < 1 ||
    childAge > 25 ||
    !institution ||
    !parentFullName ||
    !parentPhone ||
    !EMAIL_PATTERN.test(parentEmail)
  ) {
    redirect(`${page}?error=1${groupQuery}`);
  }
  // The child's age must fit the chosen age group
  const { minAge, maxAge } = entry.ageGroup;
  if ((minAge !== null && childAge < minAge) || (maxAge !== null && childAge > maxAge)) {
    redirect(`${page}?error=age${groupQuery}`);
  }
  if (!(await captchaPasses(formData, 'holiday-camp'))) {
    redirect(`${page}?error=captcha${groupQuery}`);
  }
  // Shares its limit with the main pre-registration form
  if (!(await takeAttempt(`preinscription-ip:${await clientIp()}`, 5, WINDOW.tenMinutes))) {
    redirect(`${page}?error=1${groupQuery}`);
  }

  // Snapshots in French, as reception reads them
  // With its year, so last winter's requests don't mix with this one's
  const year = camp.weeks[0]?.startDate.slice(0, 4) ?? '';
  const campTitle = /\d{4}/.test(pick(camp.title, 'fr')) ? pick(camp.title, 'fr') : `${pick(camp.title, 'fr')} ${year}`.trim();
  const groupLabel = pick(entry.ageGroup.label, 'fr');
  const courseTitle = `Camp ${groupLabel} · ${entry.bundle.price} DT`;
  const campWeek = `${pick(week.label, 'fr')}, ${formatCampWeek(week, 'fr')}${week.toBeConfirmed ? ' (à confirmer)' : ''}`;

  await createDbPreinscription({
    childFullName,
    childAge,
    institution,
    schoolSystem,
    parentFullName,
    parentPhone,
    parentEmail,
    parentPhone2,
    courseSlug: null,
    courseTitle,
    campTitle,
    campWeek,
  });
  await createDbPreinscriptionNotification(childFullName, parentFullName, `${courseTitle}, ${campWeek}`, campTitle);

  revalidatePath('/admin/preinscriptions');
  revalidatePath('/admin');
  redirect(`${page}?sent=${randomUUID().slice(0, 8)}`);
}
