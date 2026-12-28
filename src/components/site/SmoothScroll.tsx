import Lenis from "lenis";
import { useEffect, useRef } from "react";

// Glides the page on mouse-wheel scrolling. Touch screens keep their own native glide.
export function SmoothScroll({ page }: { page: string }) {
  const lenisRef = useRef<Lenis | null>(null);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const root = document.documentElement;
    // The CSS smooth setting would fight with this one, so it is off while this runs.
    root.style.scrollBehavior = "auto";
    const lenis = new Lenis({ autoRaf: true, lerp: 0.1, allowNestedScroll: true });
    lenisRef.current = lenis;
    return () => {
      lenis.destroy();
      lenisRef.current = null;
      root.style.scrollBehavior = "";
    };
  }, []);

  // A new page must not inherit the glide of the previous one.
  useEffect(() => {
    lenisRef.current?.stop();
    lenisRef.current?.start();
  }, [page]);

  return null;
}
