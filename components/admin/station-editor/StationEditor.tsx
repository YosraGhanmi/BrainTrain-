'use client';

import { useState } from 'react';
import { BookOpen, MessageCircle, Type, Video } from 'lucide-react';
import ContentForm, { FormSection, TextPair, labelClass, type EditorModal } from '@/components/admin/ContentForm';
import CourseVideoField from '@/components/admin/CourseVideoField';
import { saveStationEditor } from '@/lib/admin/actions';
import type { AgeGroupEntry, StationPageContent } from '@/lib/content/types';

export default function StationEditor({ group, texts, error, modal }: {
  group: AgeGroupEntry;
  texts: StationPageContent;
  error?: boolean;
  modal?: EditorModal;
}) {
  const { page, slug } = group;
  const [busy, setBusy] = useState(false);
  const [videoFile, setVideoFile] = useState(page.videoFile);

  return (
    <ContentForm
      title={group.stage.en || group.label.en}
      action={saveStationEditor}
      modal={modal}
      busy={busy}
      changed={videoFile !== page.videoFile}
    >
      <input type="hidden" name="ageGroupSlug" value={slug} />
      {error && <p role="alert" className="text-sm text-red-700">The video could not be found. Upload it again before saving.</p>}
      <FormSection title="Introduction" icon={<Type className="size-6" />} colour="violet" initiallyOpen>
        <TextPair name="pageHeading" label="Heading" value={page.heading} />
        <p className="text-sm text-stone">Put *asterisks* around the words you want to highlight.</p>
        <TextPair name="pageIntro" label="Introduction" value={page.intro} rows={4} />
        <label className={labelClass}>
          <span>Station colour</span>
          <input name="color" type="color" defaultValue={group.color} className="block h-12 w-24 cursor-pointer rounded-xl border border-indigo-100 bg-white p-1" />
        </label>
      </FormSection>
      <FormSection title="Coach video" icon={<Video className="size-6" />} colour="blue" initiallyOpen>
        <CourseVideoField
          videoFile={page.videoFile}
          videoPoster={page.videoPoster}
          onBusyChange={setBusy}
          onChange={setVideoFile}
        />
        {slug !== '10-13' && (
          <>
            <TextPair name="pageVideoTitle" label="Coach name" value={page.videoTitle} />
            <TextPair name="pageVideoSubtitle" label="Video caption" value={page.videoSubtitle} />
          </>
        )}
      </FormSection>
      <h2 className="px-1 pt-3 text-lg font-bold text-navy">Shared text for all stations</h2>
      <FormSection title="Courses" icon={<BookOpen className="size-6" />} colour="green">
        <TextPair name="coursesHeading" label="Courses heading" value={texts.coursesHeading} />
        <TextPair name="coursesIntro" label="Courses introduction" value={texts.coursesIntro} rows={2} />
      </FormSection>
      <FormSection title="Free trial" icon={<MessageCircle className="size-6" />} colour="pink">
        <TextPair name="ctaHeading" label="Free trial heading" value={texts.ctaHeading} rows={2} />
        <TextPair name="ctaText" label="Free trial invitation" value={texts.ctaText} rows={3} />
        <p className="text-sm text-stone">Use {'{duration}'} for the length of the trial in each station.</p>
      </FormSection>
    </ContentForm>
  );
}
