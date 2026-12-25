import { getLocale, getTranslations } from 'next-intl/server';
import NotFoundView from '@/components/not-found/NotFoundView';
import { routing } from '@/i18n/routing';

// A page of the site that does not exist (an unknown address, a course or
// event that was removed): the navy 404, in the visitor's language
export default async function LocaleNotFound() {
  const locale = await getLocale();
  const t = await getTranslations('notFound');
  const prefix = locale === routing.defaultLocale ? '' : `/${locale}`;
  return (
    <NotFoundView
      labels={{ title: t('title'), text: t('text'), home: t('home'), courses: t('courses') }}
      homeHref={prefix || '/'}
      coursesHref={`${prefix}/courses`}
    />
  );
}
