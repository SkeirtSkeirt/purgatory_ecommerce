import { useEffect } from 'react';

/**
 * Locks background page scrolling on both desktop and mobile browsers (including iOS Safari)
 * while preserving the current scroll position.
 */
export function useScrollLock(isLocked) {
  useEffect(() => {
    if (!isLocked) return;

    const scrollY = window.scrollY;
    const html = document.documentElement;
    const body = document.body;

    const prevStyles = {
      htmlOverflow: html.style.overflow,
      bodyOverflow: body.style.overflow,
      bodyPosition: body.style.position,
      bodyTop: body.style.top,
      bodyLeft: body.style.left,
      bodyRight: body.style.right,
      bodyWidth: body.style.width
    };

    html.style.overflow = 'hidden';
    body.style.overflow = 'hidden';
    body.style.position = 'fixed';
    body.style.top = `-${scrollY}px`;
    body.style.left = '0';
    body.style.right = '0';
    body.style.width = '100%';

    return () => {
      html.style.overflow = prevStyles.htmlOverflow;
      body.style.overflow = prevStyles.bodyOverflow;
      body.style.position = prevStyles.bodyPosition;
      body.style.top = prevStyles.bodyTop;
      body.style.left = prevStyles.bodyLeft;
      body.style.right = prevStyles.bodyRight;
      body.style.width = prevStyles.bodyWidth;
      window.scrollTo(0, scrollY);
    };
  }, [isLocked]);
}
