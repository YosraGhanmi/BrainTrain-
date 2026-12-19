import { getTranslations } from 'next-intl/server';
import type { CourseDetailLabels } from '@/components/course/CourseDetail';
import type { AppLocale } from '@/i18n/routing';

// The fixed words of a course page in one language: read by the public course
// page and, for both languages, by the admin's course editor
export async function courseDetailLabels(locale: AppLocale): Promise<CourseDetailLabels> {
  const t = await getTranslations({ locale, namespace: 'courses' });
  const tc = await getTranslations({ locale, namespace: 'coursePage' });
  return {
    allCourses: t('allCourses'),
    enroll: t('enrollInCourse'),
    sessions: t('sessions'),
    length: tc('lengthLabel'),
    group: tc('groupLabel'),
    outcome: tc('outcomeHeading'),
    outcomeSummer: tc('outcomeHeadingSummer'),
    playVideo: tc('playVideo'),
    summerBadge: tc('summerBadge'),
    planMonthly: tc('planMonthly'),
    planMonthlyText: tc('planMonthlyText'),
    planSummerMonthlyText: tc('planSummerMonthlyText'),
    planTerm: tc('planTerm'),
    planTermText: tc('planTermText'),
    planYearly: tc('planYearly'),
    planYearlyText: tc('planYearlyText'),
    planSeason: tc('planSeason'),
    planSeasonText: tc('planSeasonText'),
  };
}
