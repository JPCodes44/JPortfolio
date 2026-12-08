import { useEffect } from "react";
import { About } from "./components/About";
import { Beyond } from "./components/Beyond";
import { ChapterRail } from "./components/ChapterRail";
import { Contact } from "./components/Contact";
import { Cursor } from "./components/Cursor";
import { Header } from "./components/Header";
import { Hero } from "./components/Hero";
import { Monolith } from "./components/Monolith";
import { Projects } from "./components/Projects";
import { SectionIndex } from "./components/SectionIndex";
import { Work } from "./components/Work";
import { ScrollTrigger, startSmoothScroll } from "./lib/motion";

export function App() {
  useEffect(() => startSmoothScroll(), []);

  // The page grows after first paint (fonts, the pinned flow scene, plates). Re-measure every trigger whenever
  // the document height changes, or triggers near the end of the page sit at stale positions and never fire.
  useEffect(() => {
    let height = 0;
    let timer = 0;
    const ro = new ResizeObserver(() => {
      const h = document.documentElement.scrollHeight;
      if (Math.abs(h - height) < 2) return;
      height = h;
      window.clearTimeout(timer);
      timer = window.setTimeout(() => ScrollTrigger.refresh(), 200);
    });
    ro.observe(document.body);
    return () => {
      ro.disconnect();
      window.clearTimeout(timer);
    };
  }, []);
  return (
    <>
      <div className="grain" aria-hidden />
      <Monolith />
      <Header />
      <ChapterRail />
      <SectionIndex />
      <main className="relative z-10">
        <Hero />
        <About />
        <Work />
        <Projects />
        <Beyond />
        <Contact />
      </main>
      <Cursor />
    </>
  );
}
