'use client';

import { useState } from 'react';
import { Video } from 'lucide-react';
import ContentForm, { FormSection, type EditorModal } from '@/components/admin/ContentForm';
import CourseVideoField from '@/components/admin/CourseVideoField';
import { saveStationEditor } from '@/lib/admin/actions';
import type { AgeGroupEntry } from '@/lib/content/types';

export default function StationEditor({ group, error, modal }: {
  group: AgeGroupEntry;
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
      compact
      busy={busy}
      changed={videoFile !== page.videoFile}
    >
      <input type="hidden" name="ageGroupSlug" value={slug} />
      {error && <p role="alert" className="text-sm text-red-700">The video could not be found. Upload it again before saving.</p>}
      <FormSection title="Coach video" icon={<Video className="size-6" />} colour="violet" initiallyOpen>
        <CourseVideoField
          videoFile={page.videoFile}
          videoPoster={page.videoPoster}
          onBusyChange={setBusy}
          onChange={setVideoFile}
        />
      </FormSection>
    </ContentForm>
  );
}
