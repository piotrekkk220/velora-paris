import { useLayoutEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);
const fade = gsap.parseEase('sine.inOut');

export function useSectionReveal<T extends HTMLElement>() {
  const ref = useRef<T>(null);

  useLayoutEffect(() => {
    const section = ref.current;
    if (!section) return;
    const items = section.querySelectorAll('.reveal-line, .fade-item');
    const isHero = section.id === 'intro';
    const isSignature = section.id === 'signature';
    let lastVisibility: boolean | undefined;
    const sync = (trigger: ScrollTrigger) => {
      const cursor = (trigger.progress - 0.5) * 2;
      const distance = Math.abs(cursor);
      const opacity =
        isSignature && cursor >= 0 ? 1 : 1 - fade(gsap.utils.clamp(0, 1, (distance - 0.19) / 0.24));
      section.style.setProperty('--copy-opacity', String(opacity));
      const visible = distance < 0.44 || (isSignature && cursor >= 0);
      if (visible !== lastVisibility) {
        items.forEach((item) => item.classList.toggle('is-visible', visible));
        lastVisibility = visible;
      }
    };
    const trigger = ScrollTrigger.create({
      trigger: section,
      start: isHero ? () => -window.innerHeight : 'top bottom',
      end: 'top -100%',
      onUpdate: sync,
      onRefresh: sync,
    });
    sync(trigger);
    return () => trigger.kill();
  }, []);

  return ref;
}
