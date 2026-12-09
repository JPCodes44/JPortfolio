import { beyond } from "../content";
import { Counter } from "./Counter";
import { PartnersFigure, UsersFigure, ViewsFigure } from "./Reels";
import { Reveal } from "./Reveal";
import { PAD } from "./type";

/** Horizontal stations for the three numbers: left, right of centre, left. */
// The widest number ("110+") keeps to the left edge until there is room for its figure beside it.
const place = ["md:ml-0", "md:ml-[36%]", "md:ml-[8%] lg:ml-0 2xl:ml-[8%]"];

/** What each number counts, drawn and moving, in the same order as `beyond.stats`. */
const figures = [ViewsFigure, PartnersFigure, UsersFigure];

/** Chapter (2): one number per screen, each with a caption and a small moving figure of what it counts. */
export function Beyond() {
  return (
    <section
      id="beyond"
      aria-labelledby="beyond-title"
      className={`overflow-x-clip pb-[20vh] ${PAD}`}
    >
      <Reveal>
        <p className="t-label text-mute">
          <span className="text-accent">(2)</span>
          <span className="ml-2" id="beyond-title">
            Beyond engineering
          </span>
        </p>
      </Reveal>
      <Reveal mode="words" select="p">
        <p className="t-lead mt-8 max-w-[22em] md:w-2/3">{beyond.intro}</p>
      </Reveal>
      {beyond.stats.map((s, k) => {
        const Fig = figures[k];
        return (
          <div
            key={s.caption}
            className="flex min-h-[85svh] flex-col justify-center gap-14 lg:flex-row lg:items-center lg:justify-start lg:gap-[6vw]"
          >
            <Reveal className={`shrink-0 ${place[k % place.length]}`}>
              <Counter
                value={s.value}
                decimals={s.decimals}
                suffix={s.suffix}
                className="t-display block"
              />
              <p className="mt-6 max-w-[30ch] text-mute md:mt-8">{s.caption}</p>
            </Reveal>
            {Fig && <Fig />}
          </div>
        );
      })}
    </section>
  );
}
