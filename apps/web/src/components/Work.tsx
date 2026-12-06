import { chapters, experiences } from "../content";
import { Reveal } from "./Reveal";
import { SectionLabel } from "./SectionLabel";
import { code, PAD } from "./type";
import { WorkEntry } from "./WorkEntry";

const i = chapters.findIndex((c) => c.id === "work");

/** Experiences, newest first, each with generous space around it. */
export function Work() {
  return (
    <section id="work" aria-labelledby="work-title" className={`pb-[30vh] ${PAD}`}>
      <div className="pb-[16vh]">
        <Reveal>
          <SectionLabel n={code(i)}>{chapters[i]?.label ?? ""}</SectionLabel>
        </Reveal>
        <Reveal mode="lines" select="h2">
          <h2 id="work-title" className="t-title mt-6">
            {chapters[i]?.label}
          </h2>
        </Reveal>
      </div>
      <div className="space-y-[34vh]">
        {experiences.map((e) => (
          <WorkEntry key={e.n} e={e} />
        ))}
      </div>
    </section>
  );
}
