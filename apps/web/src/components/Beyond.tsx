import { beyond } from "../content";
import { Counter } from "./Counter";
import { Reveal } from "./Reveal";
import { PAD } from "./type";

/** Horizontal stations for the three numbers: left, right of centre, left. */
const place = ["md:ml-0", "md:ml-[36%]", "md:ml-[8%]"];

/** Chapter (2): one number per screen, each with a caption. */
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
      {beyond.stats.map((s, k) => (
        <div key={s.caption} className="flex min-h-[85svh] items-center">
          <Reveal className={place[k % place.length]}>
            <Counter
              value={s.value}
              decimals={s.decimals}
              suffix={s.suffix}
              className="t-display block"
            />
            <p className="mt-6 max-w-[30ch] text-mute md:mt-8">{s.caption}</p>
          </Reveal>
        </div>
      ))}
    </section>
  );
}
