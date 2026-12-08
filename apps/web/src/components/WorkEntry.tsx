import type { Experience } from "../content";
import { Counter } from "./Counter";
import { PlateRow } from "./Figure";
import { Reveal } from "./Reveal";
import { GRID, MAIN_COL, THIN } from "./type";

/**
 * One experience: numeral, company, meta, one line, a metric, plain bullets, wide plates.
 * Plates are not wrapped in Reveal: they draw themselves, and a filter would break pinning.
 */
export function WorkEntry({ e }: { e: Experience }) {
  const [first, ...rest] = e.plates;
  return (
    <article aria-labelledby={`work-${e.n}`} className="relative">
      <Reveal className="t-label flex items-baseline justify-between gap-6 border-line border-t pt-3 text-mute">
        <span>{e.place}</span>
        <span className="text-right">{e.dates}</span>
      </Reveal>

      <div className={`mt-10 md:mt-14 ${GRID}`}>
        <Reveal className="md:col-span-4">
          <p aria-hidden className={`${THIN} text-[clamp(4.5rem,9vw,10rem)]`}>
            {e.n}
          </p>
        </Reveal>
        <div className={`mt-8 md:mt-0 ${MAIN_COL}`}>
          <Reveal>
            <p className="t-label text-mute">{e.role}</p>
          </Reveal>
          <Reveal mode="lines" select="h3">
            <h3 id={`work-${e.n}`} className="t-title mt-3">
              {e.company}
            </h3>
          </Reveal>
          <Reveal mode="words" select="p">
            <p className="t-lead mt-10 max-w-[24em] md:mt-14">{e.line}</p>
          </Reveal>
          <Reveal className="mt-14 flex flex-col gap-3 md:mt-20 md:flex-row md:items-end md:gap-8">
            <Counter
              value={e.metric.value}
              prefix={e.metric.prefix}
              suffix={e.metric.suffix}
              className={`${THIN} text-[clamp(3.25rem,6.5vw,7rem)] whitespace-nowrap`}
            />
            <p className="t-label max-w-[26ch] text-mute md:pb-[0.6em]">{e.metric.caption}</p>
          </Reveal>
          <Reveal select="li" className="mt-14 max-w-[62ch] md:mt-20">
            <ul className="border-line border-t">
              {e.bullets.map((b) => (
                <li key={b} className="border-line border-b py-5">
                  {b}
                </li>
              ))}
            </ul>
          </Reveal>
        </div>
      </div>

      {first && <PlateRow spec={first} wide={e.showcase} />}
      {rest.map((p) => (
        <PlateRow key={p.id} spec={p} />
      ))}
    </article>
  );
}
