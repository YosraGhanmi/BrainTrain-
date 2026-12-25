import { readContent } from '@/lib/content/store';
import Link from 'next/link';
import { upsertAgeGroup, deleteAgeGroup } from '@/lib/admin/actions';
import { requireAdminOnly } from '@/lib/admin/guard';
import DeleteIconButton from '@/components/admin/DeleteIconButton';
import PendingSubmitButton from '@/components/portal/PendingSubmitButton';
import { EMPTY_AGE_GROUP_PAGE, type AgeGroupEntry } from '@/lib/content/types';

export const dynamic = 'force-dynamic';

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-stone">{label}</span>
      {children}
    </label>
  );
}

const inputClass =
  'w-full rounded-xl border border-ink/10 bg-slate-50 px-4 py-2.5 text-sm text-ink outline-none focus:border-ink/30';

function AgeGroupForm({ group, isNew }: { group: AgeGroupEntry; isNew: boolean }) {
  return (
    <details className={`group rounded-2xl border bg-white ${isNew ? 'border-dashed border-ink/30' : 'border-ink'}`}>
      <summary className="flex cursor-pointer list-none items-center justify-between px-6 py-4 text-sm font-semibold text-ink">
        {isNew ? '+ New age group' : group.label.en || 'Untitled age group'}
        <span className="flex items-center gap-3">
          {!isNew ? <DeleteIconButton action={deleteAgeGroup.bind(null, group.slug)} /> : null}
          <span className="text-stone transition group-open:rotate-180">▾</span>
        </span>
      </summary>

      <form action={upsertAgeGroup} className="space-y-4 border-t border-ink/10 p-6">
        <input type="hidden" name="existingSlug" value={isNew ? '' : group.slug} />

        <Field label="Label (English, e.g. 6-9 years)">
          <input
            name="label_en"
            defaultValue={group.label.en}
            placeholder="Label (English, e.g. 6-9 years)"
            required
            className="w-full rounded-xl border border-ink/10 bg-slate-50 px-4 py-2.5 text-sm text-ink outline-none focus:border-ink/30"
          />
        </Field>

        <Field label="Label (French, ex. 6-9 ans)">
          <input
            name="label_fr"
            defaultValue={group.label.fr}
            placeholder="Label (French, ex. 6-9 ans)"
            className="w-full rounded-xl border border-ink/10 bg-slate-50 px-4 py-2.5 text-sm text-ink outline-none focus:border-ink/30"
          />
        </Field>

        <div className="grid grid-cols-2 gap-4">
          <Field label="From age">
            <input
              name="minAge"
              type="number"
              min={0}
              max={30}
              required
              defaultValue={group.minAge ?? ''}
              className="w-full rounded-xl border border-ink/10 bg-slate-50 px-4 py-2.5 text-sm text-ink outline-none focus:border-ink/30"
            />
          </Field>
          <Field label="To age (included)">
            <input
              name="maxAge"
              type="number"
              min={0}
              max={30}
              required
              defaultValue={group.maxAge ?? ''}
              className="w-full rounded-xl border border-ink/10 bg-slate-50 px-4 py-2.5 text-sm text-ink outline-none focus:border-ink/30"
            />
          </Field>
          <p className="col-span-2 -mt-2 text-xs text-stone">
            Children are placed in this group automatically from their date of birth, using their age on September 1st of the
            current school year.
          </p>
        </div>

        <Field label="Description (English)">
          <textarea
            name="description_en"
            defaultValue={group.description.en}
            placeholder="Description (English)"
            rows={2}
            className="w-full resize-none rounded-xl border border-ink/10 bg-slate-50 px-4 py-2.5 text-sm text-ink outline-none focus:border-ink/30"
          />
        </Field>

        <Field label="Description (French)">
          <textarea
            name="description_fr"
            defaultValue={group.description.fr}
            placeholder="Description (French)"
            rows={2}
            className="w-full resize-none rounded-xl border border-ink/10 bg-slate-50 px-4 py-2.5 text-sm text-ink outline-none focus:border-ink/30"
          />
        </Field>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Station name (English, optional, e.g. Station 1 · Discover)">
            <input name="stage_en" defaultValue={group.stage.en} className={inputClass} />
          </Field>
          <Field label="Station name (French, optional, ex. Station 1 · Discover)">
            <input name="stage_fr" defaultValue={group.stage.fr} className={inputClass} />
          </Field>
          <p className="-mt-2 text-xs text-stone sm:col-span-2">
            The part before the &quot;·&quot; shows on the photo of the age group&apos;s card on the Courses page, the part after it
            under the ages.
          </p>
        </div>

        <div className="space-y-2 rounded-xl border border-ink/10 bg-slate-50/60 p-4">
          <label className="flex items-start gap-3 text-sm text-ink">
            <input type="checkbox" name="singlePage" defaultChecked={group.singlePage} className="mt-0.5 h-4 w-4" />
            <span>
              <span className="font-semibold">All its courses on one page</span>
              <span className="block text-xs text-stone">
                The courses show as tabs on the age group&apos;s page, and each course&apos;s own page redirects there.
                Unticked: a card per course, each opening its own page.
              </span>
            </span>
          </label>
          {group.singlePage && !isNew ? (
            <Link
              href={`/admin/courses/station/${encodeURIComponent(group.slug)}`}
              className="inline-flex text-xs font-semibold text-accent underline-offset-2 hover:underline"
            >
              Edit this page (heading, coach video, texts) in Courses
            </Link>
          ) : null}
        </div>

        <Field label="Image (shown on the age group's card, optional)">
          <div className="flex items-center gap-4">
            {group.image ? (
              <img src={group.image} alt="" className="h-16 w-16 rounded-xl border border-ink/10 object-cover" />
            ) : null}
            <input name="image" type="file" accept="image/*" className="block flex-1 text-sm text-ink" />
          </div>
        </Field>

        <div className="flex justify-end">
          <PendingSubmitButton
            className="rounded-full bg-ink px-5 py-2 text-xs font-semibold uppercase tracking-[0.2em] text-white transition hover:bg-stone/90"
          >
            {isNew ? 'Add age group' : 'Save'}
          </PendingSubmitButton>
        </div>
      </form>
    </details>
  );
}

export default async function AdminAgeGroupsPage(props: { searchParams: Promise<{ saved?: string; error?: string }> }) {
  const searchParams = await props.searchParams;
  await requireAdminOnly();
  const { ageGroups } = await readContent();
  const blank: AgeGroupEntry = {
    slug: '',
    label: { en: '', fr: '' },
    description: { en: '', fr: '' },
    icon: 'Puzzle',
    image: '',
    minAge: null,
    maxAge: null,
    stage: { en: '', fr: '' },
    color: '#3d7fff',
    singlePage: false,
    page: EMPTY_AGE_GROUP_PAGE,
  };

  return (
    <div>
      <h1 className="text-center font-display text-4xl font-semibold text-ink">Age groups</h1>

      {searchParams.saved ? <p className="mt-6 text-center text-sm font-semibold text-emerald-600">Saved.</p> : null}
      {searchParams.error ? <p className="mt-6 text-center text-sm font-semibold text-red-600">Check the label and the ages.</p> : null}

      <div className="mt-8 space-y-6">
        <AgeGroupForm group={blank} isNew />

        {ageGroups.map((group) => (
          <AgeGroupForm key={group.slug} group={group} isNew={false} />
        ))}

      </div>
    </div>
  );
}
