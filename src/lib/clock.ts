import { useEffect } from 'react';
import { snapshot, patch } from './profile';
import { day } from './schedule';
export function useClock(engaged: boolean) {
  useEffect(() => {
    if (!engaged) return;
    let active = Date.now();
    const touch = () => {
      active = Date.now();
    };
    const events = ['pointerdown', 'keydown', 'scroll', 'visibilitychange'];
    for (const event of events) document.addEventListener(event, touch);
    const timer = setInterval(() => {
      if (
        document.hidden ||
        !document.hasFocus() ||
        (Date.now() - active > 180000 && (document.querySelector('video')?.paused ?? true))
      )
        return;
      const { minutes } = snapshot();
      patch({ minutes: { ...minutes, [day()]: (minutes[day()] ?? 0) + 1 } });
    }, 60000);
    return () => {
      clearInterval(timer);
      for (const event of events) document.removeEventListener(event, touch);
    };
  }, [engaged]);
}
