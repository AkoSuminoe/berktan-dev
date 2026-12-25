'use client';

import dynamic from 'next/dynamic';
import { useCallback, useRef } from 'react';
import * as stills from '@/lib/stills';
import SceneFrame from '@/components/three/SceneFrame';
import SubtitleDemo, { type Activity } from './SubtitleDemo';

const WhisperCanvas = dynamic(() => import('./WhisperCanvas'), { ssr: false });

/* The scene and the form it reports on. The state is passed by ref: it changes
   with every poll, and nothing but the render loop needs to hear about it. */
export default function WhisperDemo() {
  const activity = useRef<Activity>({ phase: 'idle', progress: 0 });
  const onActivity = useCallback((next: Activity) => {
    activity.current = next;
  }, []);

  return (
    <>
      <SceneFrame
        still={stills.whisper}
        alt="A sound wave running into an open laptop and coming out the other side as subtitle blocks."
        media="all"
        sizes="(min-width: 896px) 848px, 100vw"
        className="mb-6 aspect-[7/3] [mask-image:linear-gradient(90deg,transparent,#000_9%,#000_88%,transparent)] max-sm:-ml-[22%] max-sm:mb-8 max-sm:w-[144%]"
      >
        {(scene) => <WhisperCanvas activity={activity} {...scene} />}
      </SceneFrame>
      <SubtitleDemo onActivity={onActivity} />
    </>
  );
}
