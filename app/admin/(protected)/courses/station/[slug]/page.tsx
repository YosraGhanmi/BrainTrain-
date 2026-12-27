import { createHash } from 'node:crypto';
import { notFound, redirect } from 'next/navigation';
import StationEditor from '@/components/admin/station-editor/StationEditor';
import { requireAdminOnly } from '@/lib/admin/guard';
import { readContent } from '@/lib/content/store';

export const dynamic = 'force-dynamic';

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

  const version = createHash('sha1').update(JSON.stringify([group, content.stationPage])).digest('hex');
  return <StationEditor key={version} group={group} texts={content.stationPage} error={Boolean(searchParams.error)} />;
}
