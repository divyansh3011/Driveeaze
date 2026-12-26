import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);
gsap.config({ nullTargetWarn: false });

/**
 * Unified FirstGear GSAP motion tokens.
 * Tuned for calm, premium SaaS responsiveness: never abrupt, never sluggish.
 */
export const FG_MOTION = {
  page: { y: 10, duration: 0.36, ease: 'power2.out' },
  section: { y: 14, duration: 0.46, stagger: 0.06, ease: 'power2.out' },
  card: { y: 12, duration: 0.42, stagger: 0.05, ease: 'power3.out' },
  viewSwap: { y: 8, duration: 0.28, ease: 'power2.out' },
  modal: { y: 14, scale: 0.985, duration: 0.34, ease: 'power3.out' },
  backdrop: { duration: 0.26, ease: 'power2.out' },
  popover: { y: 8, scale: 0.985, duration: 0.24, ease: 'power2.out' },
  drawer: { duration: 0.34, ease: 'power3.out' },
  toast: { y: 12, duration: 0.32, ease: 'power3.out' },
  counter: { duration: 0.85, ease: 'power3.out' },
} as const;

export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined') return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * Smooth page-level entrance on route changes.
 */
export function animatePageEnter(container: HTMLElement | null): gsap.Context | null {
  if (!container) return null;
  if (prefersReducedMotion()) {
    gsap.set(container, { opacity: 1, y: 0, clearProps: 'transform,opacity' });
    return null;
  }
  return gsap.context(() => {
    gsap.fromTo(
      container,
      { opacity: 0, y: FG_MOTION.page.y },
      {
        opacity: 1,
        y: 0,
        duration: FG_MOTION.page.duration,
        ease: FG_MOTION.page.ease,
        clearProps: 'transform,opacity',
      },
    );
  }, container);
}

/**
 * Staggers children matching selector cleanly on mount/view transitions.
 * Guarantees elements settle at opacity: 1 and clean transform even on reduced motion.
 */
export function animateStaggerIn(
  container: HTMLElement | null,
  selector = '[data-fg-reveal]',
  options?: { y?: number; stagger?: number; duration?: number; delay?: number; ease?: string },
): gsap.Context | null {
  if (!container) return null;
  const targets = container.querySelectorAll(selector);
  if (!targets.length) return null;

  if (prefersReducedMotion()) {
    gsap.set(targets, { opacity: 1, y: 0, clearProps: 'transform,opacity' });
    return null;
  }

  return gsap.context(() => {
    gsap.fromTo(
      targets,
      { opacity: 0, y: options?.y ?? FG_MOTION.section.y },
      {
        opacity: 1,
        y: 0,
        duration: options?.duration ?? FG_MOTION.section.duration,
        stagger: options?.stagger ?? FG_MOTION.section.stagger,
        delay: options?.delay ?? 0,
        ease: options?.ease ?? FG_MOTION.section.ease,
        clearProps: 'transform,opacity',
      },
    );
  }, container);
}

/**
 * Smooth fade-lift transition when switching tabs, calendar views, or filter views.
 */
export function animateViewSwap(
  el: HTMLElement | null,
  options?: { y?: number; duration?: number },
): gsap.core.Tween | null {
  if (!el) return null;
  if (prefersReducedMotion()) {
    gsap.set(el, { opacity: 1, y: 0, clearProps: 'transform,opacity' });
    return null;
  }
  gsap.killTweensOf(el);
  return gsap.fromTo(
    el,
    { opacity: 0, y: options?.y ?? FG_MOTION.viewSwap.y },
    {
      opacity: 1,
      y: 0,
      duration: options?.duration ?? FG_MOTION.viewSwap.duration,
      ease: FG_MOTION.viewSwap.ease,
      clearProps: 'transform,opacity',
    },
  );
}

/**
 * Controlled modal entrance combining backdrop fade and subtle panel lift/scale.
 */
export function animateModalEnter(
  backdrop: HTMLElement | null,
  panel: HTMLElement | null,
): gsap.core.Timeline | null {
  if (!backdrop && !panel) return null;
  if (prefersReducedMotion()) {
    if (backdrop) gsap.set(backdrop, { opacity: 1 });
    if (panel) gsap.set(panel, { opacity: 1, y: 0, scale: 1, clearProps: 'transform,opacity' });
    return null;
  }
  const tl = gsap.timeline();
  if (backdrop) {
    tl.fromTo(
      backdrop,
      { opacity: 0 },
      { opacity: 1, duration: FG_MOTION.backdrop.duration, ease: FG_MOTION.backdrop.ease },
      0,
    );
  }
  if (panel) {
    tl.fromTo(
      panel,
      { opacity: 0, y: FG_MOTION.modal.y, scale: FG_MOTION.modal.scale },
      {
        opacity: 1,
        y: 0,
        scale: 1,
        duration: FG_MOTION.modal.duration,
        ease: FG_MOTION.modal.ease,
        clearProps: 'transform,opacity',
      },
      0.03,
    );
  }
  return tl;
}

/**
 * Smooth entrance for dropdowns, search popovers, and notification menus.
 */
export function animatePopoverEnter(el: HTMLElement | null): gsap.core.Tween | null {
  if (!el) return null;
  if (prefersReducedMotion()) {
    gsap.set(el, { opacity: 1, y: 0, scale: 1, clearProps: 'transform,opacity' });
    return null;
  }
  return gsap.fromTo(
    el,
    { opacity: 0, y: FG_MOTION.popover.y, scale: FG_MOTION.popover.scale },
    {
      opacity: 1,
      y: 0,
      scale: 1,
      duration: FG_MOTION.popover.duration,
      ease: FG_MOTION.popover.ease,
      clearProps: 'transform,opacity',
    },
  );
}

/**
 * Smooth slide-in for mobile navigation drawers and side panels.
 */
export function animateDrawerEnter(
  backdrop: HTMLElement | null,
  panel: HTMLElement | null,
): gsap.core.Timeline | null {
  if (!backdrop && !panel) return null;
  if (prefersReducedMotion()) {
    if (backdrop) gsap.set(backdrop, { opacity: 1 });
    if (panel) gsap.set(panel, { x: 0, clearProps: 'transform' });
    return null;
  }
  const tl = gsap.timeline();
  if (backdrop) {
    tl.fromTo(
      backdrop,
      { opacity: 0 },
      { opacity: 1, duration: FG_MOTION.backdrop.duration, ease: FG_MOTION.backdrop.ease },
      0,
    );
  }
  if (panel) {
    tl.fromTo(
      panel,
      { x: '-100%' },
      { x: '0%', duration: FG_MOTION.drawer.duration, ease: FG_MOTION.drawer.ease, clearProps: 'transform' },
      0,
    );
  }
  return tl;
}

/**
 * Subtle toast entrance from below without snapping or overshooting.
 */
export function animateToastEnter(el: HTMLElement | null): gsap.core.Tween | null {
  if (!el) return null;
  if (prefersReducedMotion()) {
    gsap.set(el, { opacity: 1, y: 0, clearProps: 'transform,opacity' });
    return null;
  }
  return gsap.fromTo(
    el,
    { opacity: 0, y: FG_MOTION.toast.y },
    {
      opacity: 1,
      y: 0,
      duration: FG_MOTION.toast.duration,
      ease: FG_MOTION.toast.ease,
      clearProps: 'transform,opacity',
    },
  );
}

/**
 * Adds scroll-triggered subtle reveal & optional depth parallax on long operational pages.
 */
export function animateScrollSections(
  container: HTMLElement | null,
  selector = '[data-fg-scroll]',
): gsap.Context | null {
  if (!container) return null;
  if (prefersReducedMotion()) {
    gsap.set(container.querySelectorAll(selector), { opacity: 1, y: 0, clearProps: 'transform,opacity' });
    return null;
  }

  return gsap.context(() => {
    const elements = gsap.utils.toArray<HTMLElement>(selector);
    elements.forEach((el) => {
      gsap.fromTo(
        el,
        { opacity: 0, y: 18 },
        {
          opacity: 1,
          y: 0,
          duration: 0.52,
          ease: 'power2.out',
          clearProps: 'transform,opacity',
          scrollTrigger: {
            trigger: el,
            start: 'top 90%',
            once: true,
          },
        },
      );
    });

    const parallaxEls = gsap.utils.toArray<HTMLElement>('[data-fg-parallax]');
    parallaxEls.forEach((el) => {
      const speed = Number(el.dataset.fgParallax || 16);
      gsap.to(el, {
        y: -speed,
        ease: 'none',
        scrollTrigger: {
          trigger: el,
          start: 'top bottom',
          end: 'bottom top',
          scrub: true,
        },
      });
    });
  }, container);
}

/**
 * Animates a numeric value smoothly for KPI counters.
 */
export function animateCounter(
  el: HTMLElement | null,
  target: number,
  format: (n: number) => string,
  duration = FG_MOTION.counter.duration,
  fromValue = 0,
): gsap.core.Tween | null {
  if (!el) return null;
  if (prefersReducedMotion()) {
    el.textContent = format(target);
    return null;
  }
  const obj = { value: fromValue };
  return gsap.to(obj, {
    value: target,
    duration,
    ease: FG_MOTION.counter.ease,
    onUpdate: () => {
      el.textContent = format(obj.value);
    },
    onComplete: () => {
      el.textContent = format(target);
    },
  });
}

export { gsap, ScrollTrigger };
