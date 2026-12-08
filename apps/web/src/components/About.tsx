import { about, chapters, facts } from "../content";
import { Reveal } from "./Reveal";
import { SectionLabel } from "./SectionLabel";
import { code, PAD } from "./type";

const n = code(chapters.findIndex((c) => c.id === "about"));

/** Fact strip, then a few large sentences in the left two-thirds. */
export function About() {
  return (
    <section id="about" className={`pt-[24vh] pb-[30vh] ${PAD}`}>
      <Reveal>
        <SectionLabel n={n}>About</SectionLabel>
      </Reveal>
      <Reveal each className="mt-8 grid border-line border-t md:grid-cols-4">
        {facts.map((f) => (
          <dl
            key={f.k}
            className="border-line border-b py-4 md:border-b md:border-l md:px-5 md:py-5 md:first:border-l-0 md:first:pl-0"
          >
            <dt className="t-label text-mute">{f.k}</dt>
            <dd className="mt-1.5 max-w-[30ch]">{f.v}</dd>
          </dl>
        ))}
      </Reveal>
      <div className="mt-[18vh] space-y-[1.1em] md:w-2/3">
        {about.map((s) => (
          <Reveal key={s} mode="words" select="p">
            <p className="t-lead">{s}</p>
          </Reveal>
        ))}
      </div>
    </section>
  );
}
