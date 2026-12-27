import { createScene } from './engine';
import type { View } from './bridge';

let scene: Awaited<ReturnType<typeof createScene>> | undefined;
let latest: View;
self.onmessage = async ({
  data,
}: MessageEvent<{ canvas?: OffscreenCanvas; view: View; fonts: string[] }>) => {
  latest = data.view;
  if (data.canvas) {
    try {
      const fonts = (self as unknown as { fonts: FontFaceSet }).fonts;
      const loading = data.fonts.map(async (url, i) => {
        const face = new FontFace('Cormorant Garamond', 'url(' + url + ')', {
          weight: '300 700',
          style: i ? 'italic' : 'normal',
        });
        fonts.add(await face.load());
      });
      [scene] = await Promise.all([
        createScene(data.canvas, (frame) => self.postMessage(frame)),
        Promise.allSettled(loading),
      ]);
    } catch {
      self.postMessage({ failed: true });
      return;
    }
  }
  scene?.update(latest);
};
