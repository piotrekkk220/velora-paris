import { useEffect, useRef } from 'react';

import { SPRAY_START } from '@/config';

export function useSpraySound() {
  const audio = useRef<AudioContext | null>(null);
  useEffect(
    () => () => {
      if (audio.current) void audio.current.close();
      audio.current = null;
    },
    [],
  );

  return () => {
    if (!window.AudioContext) return;

    try {
      const context = audio.current ?? new AudioContext();
      audio.current = context;
      void context
        .resume()
        .then(() => {
          if (context.state !== 'running') return;
          const duration = 0.25;
          const buffer = context.createBuffer(
            1,
            Math.round(context.sampleRate * duration),
            context.sampleRate,
          );
          const samples = buffer.getChannelData(0);
          for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;

          const noise = context.createBufferSource();
          const high = context.createBiquadFilter();
          const low = context.createBiquadFilter();
          const level = context.createGain();
          noise.buffer = buffer;
          high.type = 'highpass';
          high.frequency.value = 2300;
          low.type = 'lowpass';
          const start = context.currentTime + SPRAY_START;
          low.frequency.setValueAtTime(8100, start);
          low.frequency.exponentialRampToValueAtTime(2900, start + duration);
          level.gain.setValueAtTime(0.0001, start);
          level.gain.exponentialRampToValueAtTime(0.105, start + 0.023);
          level.gain.exponentialRampToValueAtTime(0.0001, start + duration);
          noise.connect(high).connect(low).connect(level).connect(context.destination);
          noise.start(start);
        })
        .catch(() => {
          /* The visual effect remains available when audio is blocked. */
        });
    } catch {
      /* Audio may be unavailable in the browser. */
    }
  };
}
