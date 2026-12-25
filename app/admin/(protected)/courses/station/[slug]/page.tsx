import { createHash } from 'node:crypto';
import { notFound, redirect } from 'next/navigation';
import StationEditor from '@/components/admin/station-editor/StationEditor';
import { requireAdminOnly } from '@/lib/admin/guard';
import { readContent } from '@/lib/content/store';
import { ageSpan } from '@/lib/content/station';

export const dynamic = 'force-dynamic';

// 2 → "2h", 1.5 → "1h30"
const hours = (h: number) => (Number.isInteger(h) ? `${h}h` : `${Math.floor(h)}h${String(Math.round((h % 1) * 60)).padStart(2, '0')}`);

// An age group shown as one page, in the station page editor:
// /admin/courses/station/<age group>
export default async function AdminStationEditorPage(props: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ saved?: string; error?: string }>;
}) {
  const [{ slug }, searchParams] = await Promise.all([props.params, props.searchParams]);
  await requireAdminOnly();
  const content = await readContent();
  const group = content.ageGroups.find((g) => g.slug === slug);
  if (!group) notFound();
  // Shown as cards, each course on its own page: nothing to edit here
  if (!group.singlePage) redirect('/admin/courses');

  const { classFormat, contact } = content;
  const courses = content.courses.filter((c) => c.ageGroupSlug === slug && !c.summer);
  const fallback = courses.find((c) => c.videoFile);

  // A save reloads this page: a new key starts the editor over from what was saved
  const version = createHash('sha1')
    .update(JSON.stringify({ group, stationPage: content.stationPage }))
    .digest('hex');

  return (
    <StationEditor
      key={version}
      slug={slug}
      stage={group.stage}
      label={group.label}
      color={group.color}
      page={group.page}
      texts={content.stationPage}
      courses={courses.map((c) => ({
        slug: c.slug,
        name: c.title,
        sessions: c.sessions,
        hours: hours(c.sessionHours ?? classFormat.sessionHours),
        color: c.color,
        icon: c.icon,
      }))}
      facts={{
        sessionHours: hours(classFormat.sessionHours),
        groupSize: classFormat.maxGroupSize,
        ages: ageSpan(group.minAge, group.maxAge, group.label.en),
      }}
      image={group.image}
      fallbackVideo={fallback?.videoFile ? { videoFile: fallback.videoFile, videoPoster: fallback.videoPoster ?? '' } : null}
      familyDiscountPercent={content.familyDiscountPercent}
      contact={{
        phone: contact.phone.value,
        email: contact.email.value,
        address: [contact.address.street, contact.address.city].filter(Boolean).join(', '),
      }}
      publicHref={`/courses/${encodeURIComponent(slug)}`}
      notice={searchParams.error ? 'error' : searchParams.saved ? 'saved' : null}
    />
  );
}
