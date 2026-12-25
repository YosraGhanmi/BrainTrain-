import { readContent } from '@/lib/content/store';
import { updateCoursesStory } from '@/lib/admin/actions';
import { requireAdminOnly } from '@/lib/admin/guard';
import PendingSubmitButton from '@/components/portal/PendingSubmitButton';
import type { CoursesStoryContent, CoursesStoryPoint, CoursesStoryTextKey, LocalizedString } from '@/lib/content/types';

export const dynamic = 'force-dynamic';

const LANGS = [
  { suffix: 'En', locale: 'en', language: 'English' },
  { suffix: 'Fr', locale: 'fr', language: 'French' },
] as const;

const labelClass = 'text-xs font-semibold uppercase tracking-[0.2em] text-stone';
const inputClass = 'w-full rounded-xl border border-ink/15 px-4 py-3 text-sm text-ink';

// One field in English and French, side by side
function LangField({ name, label, value, rows }: { name: string; label: string; value: LocalizedString; rows?: number }) {
  return (
    <div className="grid gap-4 md:grid-cols-2">
      {LANGS.map(({ suffix, locale, language }) => (
        <div key={suffix} className="space-y-2">
          <label htmlFor={`${name}${suffix}`} className={labelClass}>
            {label} ({language})
          </label>
          {rows ? (
            <textarea id={`${name}${suffix}`} name={`${name}${suffix}`} defaultValue={value[locale]} rows={rows} className={inputClass} />
          ) : (
            <input id={`${name}${suffix}`} name={`${name}${suffix}`} defaultValue={value[locale]} className={inputClass} />
          )}
        </div>
      ))}
    </div>
  );
}

function Section({ step, title, hint, children }: { step: number; title: string; hint: string; children: React.ReactNode }) {
  return (
    <fieldset className="space-y-5 rounded-2xl border border-ink/10 bg-white p-6">
      <legend className="sr-only">{title}</legend>
      <div>
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-accent">Part {step}</p>
        <h2 className="mt-1 font-display text-2xl font-semibold text-ink">{title}</h2>
        <p className="mt-1 text-sm text-stone">{hint}</p>
      </div>
      {children}
    </fieldset>
  );
}

function Points({ name, label, points }: { name: string; label: string; points: CoursesStoryPoint[] }) {
  return (
    <div className="space-y-4">
      {points.map((point, i) => (
        <div key={i} className="space-y-3 rounded-xl border border-ink/10 bg-slate-50/60 p-4">
          <p className="text-sm font-semibold text-ink">
            {label} {i + 1}
          </p>
          <LangField name={`${name}${i}Title`} label="Title" value={point.title} />
          <LangField name={`${name}${i}Body`} label="Text" value={point.body} rows={2} />
        </div>
      ))}
    </div>
  );
}

export default async function AdminCoursesStoryPage(props: { searchParams: Promise<{ saved?: string; error?: string }> }) {
  const searchParams = await props.searchParams;
  await requireAdminOnly();
  const content = await readContent();
  const story: CoursesStoryContent = content.coursesStory;
  const text = (key: CoursesStoryTextKey, label: string, rows?: number) => (
    <LangField name={key} label={label} value={story[key]} rows={rows} />
  );
  const stars = 'words in *stars* are highlighted';

  return (
    <div>
      <h1 className="text-center font-display text-4xl font-semibold text-ink">Courses page story</h1>
      <p className="mx-auto mt-3 max-w-2xl text-center text-sm text-stone">
        The Courses page opens with the age group picker, then a road with three stops leads to the problem, our answer and the
        vision, and the age group carousel closes the page. Leave a field empty to hide it.
      </p>

      {searchParams.saved ? <p className="mt-6 text-center text-sm font-semibold text-emerald-600">Saved.</p> : null}
      {searchParams.error ? <p className="mt-6 text-center text-sm font-semibold text-red-600">The photo must be an image.</p> : null}

      <form action={updateCoursesStory} className="mt-8 space-y-6">
        <Section step={1} title="Opening" hint="The top of the page. The age group cards beside it come from Age groups (their photo, ages and station name).">
          {text('eyebrow', 'Small line above')}
          {text('heading', `Heading, ${stars}`, 2)}
          {text('intro', 'Text under the heading', 3)}
          {text('levelTestNote', 'Note for children with experience (the "Book a level test" link follows it)', 2)}
          {text('pickHeading', 'Heading over the age group cards (also over the carousel at the bottom)')}
          {text('pickIntro', 'Text under it')}
        </Section>

        <Section step={2} title="The road" hint="The three stops under the opening, each linking to its part of the page.">
          {text('problemRoadTitle', 'Stop 1: name')}
          {text('problemRoadText', 'Stop 1: text', 2)}
          {text('answerRoadTitle', 'Stop 2: name')}
          {text('answerRoadText', 'Stop 2: text', 2)}
          {text('visionRoadTitle', 'Stop 3: name')}
          {text('visionRoadText', 'Stop 3: text', 2)}
        </Section>

        <Section step={3} title="The problem" hint="What is missing today, beside a photo. Points with an empty title are hidden.">
          {text('problemEyebrow', 'Small line above')}
          {text('problemHeading', `Heading, ${stars}`, 2)}
          {text('problemIntro', 'Text under the heading', 2)}
          <div className="space-y-2">
            <label htmlFor="problemImage" className={labelClass}>
              Photo (a square photo works best)
            </label>
            <div className="flex items-center gap-4">
              {story.problemImage ? (
                <img src={story.problemImage} alt="" className="h-20 w-20 rounded-xl border border-ink/10 object-cover" />
              ) : null}
              <input id="problemImage" name="problemImage" type="file" accept="image/*" className="block flex-1 text-sm text-ink" />
            </div>
          </div>
          {text('problemImageAlt', 'What the photo shows, for screen readers')}
          <div className="space-y-3 rounded-xl border border-ink/10 bg-slate-50/60 p-4">
            <p className="text-sm font-semibold text-ink">Labels around the photo (code, AI, robotics icons, in that order)</p>
            {story.problemTags.map((tag, i) => (
              <LangField key={i} name={`problemTag${i}`} label={`Label ${i + 1}`} value={tag} />
            ))}
          </div>
          <Points name="problems" label="Problem" points={story.problems} />
        </Section>

        <Section step={4} title="Our answer" hint="How BrainTrain answers it, on the turning wheel. Points with an empty title are hidden.">
          {text('answerEyebrow', 'Small line above')}
          {text('answerHeading', `Heading, ${stars}`, 2)}
          {text('answerIntro', 'Text under the heading', 2)}
          <Points name="answers" label="Answer" points={story.answers} />
        </Section>

        <Section step={5} title="The vision" hint="Where it leads, with an icon per quality (a lightbulb, building blocks, a flag). Line breaks in the statement are kept.">
          {text('visionEyebrow', 'Small line above')}
          {text('visionHeading', `Statement, ${stars}`, 3)}
          <Points name="visions" label="Quality" points={story.visions} />
        </Section>

        <Section
          step={6}
          title="WhatsApp messages"
          hint={'The messages the "Book a free trial class" and "Book a level test" buttons open in WhatsApp, here and on the age group pages. {age} is replaced by the age group (6-9 years); on a page without one, "({age})" is left out.'}
        >
          {text('trialMessage', 'Free trial class', 2)}
          {text('levelTestMessage', 'Level test', 2)}
        </Section>

        <div className="flex justify-end">
          <PendingSubmitButton className="rounded-full bg-ink px-6 py-2.5 text-sm font-semibold uppercase tracking-[0.2em] text-white transition hover:bg-stone/90">
            Save the story
          </PendingSubmitButton>
        </div>
      </form>
    </div>
  );
}
