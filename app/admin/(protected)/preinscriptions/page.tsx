import { ClipboardCheck } from 'lucide-react';
import { requirePreinscriptionAccess, updatePreinscriptionRouting } from '@/lib/preinscription/actions';
import PendingSubmitButton from '@/components/portal/PendingSubmitButton';
import { getDbPreinscriptionSetting, listDbPreinscriptions } from '@/lib/db/preinscriptions';
import { schoolSystemLabel } from '@/lib/preinscription/school-systems';
import { readContent } from '@/lib/content/store';
import PreinscriptionsBoard, { type BoardKind, type BoardRow } from '@/components/admin/PreinscriptionsBoard';

export const dynamic = 'force-dynamic';

export default async function AdminPreinscriptionsPage(props: { searchParams: Promise<{ saved?: string; show?: string }> }) {
  const searchParams = await props.searchParams;
  const session = await requirePreinscriptionAccess();
  const [routeToForm, allSubmissions] = await Promise.all([getDbPreinscriptionSetting(), listDbPreinscriptions()]);
  // Camp requests carry the camp; summer requests name a summer course;
  // everything else is a school-year pre-registration
  const summerSlugs = new Set((await readContent()).courses.filter((c) => c.summer).map((c) => c.slug));
  const rows: BoardRow[] = allSubmissions.map((e) => ({
    id: e.id,
    kind: e.campTitle ? 'camps' : e.courseSlug && summerSlugs.has(e.courseSlug) ? 'summer' : 'courses',
    childFullName: e.childFullName,
    childAge: e.childAge,
    institution: e.institution,
    schoolSystem: schoolSystemLabel(e.schoolSystem, 'en') ?? '',
    parentFullName: e.parentFullName,
    parentPhone: e.parentPhone,
    parentPhone2: e.parentPhone2 ?? '',
    parentEmail: e.parentEmail ?? '',
    course: e.courseTitle ?? '',
    camp: e.campTitle ?? '',
    week: e.campWeek ?? '',
    createdAt: e.createdAt.getTime(),
    submitted: e.createdAt.toLocaleDateString('fr-FR'),
  }));
  const initialKind: BoardKind = searchParams.show === 'camps' || searchParams.show === 'summer' ? searchParams.show : 'courses';

  return (
    <div>
      <h1 className="font-display text-3xl font-semibold text-ink">Preinscriptions</h1>

      {searchParams.saved ? <p className="mt-4 text-sm font-semibold text-emerald-600">Saved.</p> : null}

      <div className="mt-6 rounded-2xl border border-ink/10 bg-white p-5 shadow-soft">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
              <ClipboardCheck className="h-5 w-5" />
            </span>
            <div>
              <h2 className="font-display text-lg font-semibold text-ink">Register button destination</h2>
              <p className="mt-1 text-sm text-stone">
                When enabled, "Inscrire votre enfant" opens the preinscription form. Otherwise it opens the courses page.
              </p>
            </div>
          </div>

          <form action={updatePreinscriptionRouting} className="flex items-center gap-3">
            <label className="flex items-center gap-2 text-sm font-semibold text-ink">
              <input
                type="checkbox"
                name="routeRegisterToForm"
                defaultChecked={routeToForm}
                disabled={session.kind !== 'admin'}
                className="h-4 w-4 rounded border-ink/20 text-accent focus:ring-accent"
              />
              Route to preinscription form
            </label>
            {session.kind === 'admin' ? (
              <PendingSubmitButton className="rounded-full bg-ink px-5 py-2 text-xs font-bold uppercase tracking-wide text-white transition hover:bg-accent">
                Save
              </PendingSubmitButton>
            ) : null}
          </form>
        </div>
        {session.kind !== 'admin' ? (
          <p className="mt-3 text-xs font-semibold uppercase tracking-wide text-stone">Only admin can change this setting.</p>
        ) : null}
      </div>

      <PreinscriptionsBoard rows={rows} initialKind={initialKind} />
    </div>
  );
}
