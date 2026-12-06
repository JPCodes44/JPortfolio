import { useEffect, useRef } from "react";
import { Guestbook } from "./components/Guestbook";
import { Hero } from "./components/Hero";
import { gsap, prefersReducedMotion, startSmoothScroll, useGSAP } from "./lib/motion";

const projects = [
  { title: "Project one", blurb: "Replace with a real project." },
  { title: "Project two", blurb: "Replace with a real project." },
  { title: "Project three", blurb: "Replace with a real project." },
];

export function App({ backend }: { backend: boolean }) {
  const grid = useRef<HTMLElement>(null);

  useEffect(() => startSmoothScroll(), []);

  useGSAP(
    () => {
      if (prefersReducedMotion()) return;
      gsap.from(".card", {
        y: 60,
        opacity: 0,
        stagger: 0.12,
        ease: "power3.out",
        scrollTrigger: { trigger: grid.current, start: "top 80%" },
      });
    },
    { scope: grid },
  );

  return (
    <>
      <div className="scroll-progress fixed inset-x-0 top-0 z-50 h-1 bg-accent" />
      <Hero />
      <section ref={grid} className="mx-auto grid max-w-5xl gap-6 px-6 py-32 md:grid-cols-3">
        {projects.map((p) => (
          <article
            key={p.title}
            className="card rounded-2xl border border-current/10 p-6 transition-colors hover:border-accent"
          >
            <h2 className="text-xl font-semibold">{p.title}</h2>
            <p className="mt-2 opacity-70">{p.blurb}</p>
          </article>
        ))}
      </section>
      {backend ? (
        <Guestbook />
      ) : (
        <p className="pb-24 text-center opacity-60">
          Convex is not connected. Run <code>bun run dev:backend</code> and set VITE_CONVEX_URL.
        </p>
      )}
    </>
  );
}
