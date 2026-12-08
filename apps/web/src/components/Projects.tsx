import { chapters, type Project, projects } from "../content";
import { PlateRow } from "./Figure";
import { Reveal } from "./Reveal";
import { SectionLabel } from "./SectionLabel";
import { code, GRID, MAIN_COL, PAD, THIN } from "./type";

const i = chapters.findIndex((c) => c.id === "projects");

function ProjectEntry({ p, n }: { p: Project; n: string }) {
  return (
    <article aria-labelledby={`project-${n}`}>
      <Reveal className="t-label flex items-baseline justify-between gap-6 border-line border-t pt-3 text-mute">
        <span>{p.kind}</span>
        <span className="shrink-0 text-right">{p.dates}</span>
      </Reveal>
      <div className={`mt-10 md:mt-14 ${GRID}`}>
        <Reveal className="md:col-span-4">
          <p aria-hidden className={`${THIN} text-[clamp(4.5rem,9vw,10rem)]`}>
            {n}
          </p>
        </Reveal>
        <div className={`mt-8 md:mt-0 ${MAIN_COL}`}>
          <Reveal mode="lines" select="h3">
            <h3 id={`project-${n}`} className="t-title">
              {p.name}
            </h3>
          </Reveal>
          <Reveal mode="words" select="p">
            <p className="t-lead mt-10 max-w-[24em] md:mt-14">{p.body}</p>
          </Reveal>
          {p.stats.length > 0 && (
            <Reveal each className="mt-12 flex gap-12 md:mt-16 md:gap-16">
              {p.stats.map((s) => (
                <p key={s.k} className="flex flex-col gap-2">
                  <span className={`${THIN} text-[clamp(2.75rem,4.5vw,4.5rem)]`}>{s.v}</span>
                  <span className="t-label text-mute">{s.k}</span>
                </p>
              ))}
            </Reveal>
          )}
          {p.href && (
            <Reveal className="mt-10">
              <a href={p.href} className="link t-label" target="_blank" rel="noreferrer">
                {p.href.replace(/^https?:\/\//, "").replace(/\/$/, "")}
                <span aria-hidden className="ml-2 text-accent">
                  ↗
                </span>
              </a>
            </Reveal>
          )}
        </div>
      </div>
      <PlateRow spec={p.plate} />
    </article>
  );
}

/** Personal projects, same grammar as work entries. */
export function Projects() {
  return (
    <section id="projects" aria-labelledby="projects-title" className={`pb-[30vh] ${PAD}`}>
      <div className="pb-[16vh]">
        <Reveal>
          <SectionLabel n={code(i)}>{chapters[i]?.label ?? ""}</SectionLabel>
        </Reveal>
        <Reveal mode="lines" select="h2">
          <h2 id="projects-title" className="t-title mt-6">
            {chapters[i]?.label}
          </h2>
        </Reveal>
      </div>
      <div className="space-y-[34vh]">
        {projects.map((p, k) => (
          <ProjectEntry key={p.name} p={p} n={String(k + 1).padStart(2, "0")} />
        ))}
      </div>
    </section>
  );
}
