import { chapters, education, person, skills } from "../content";
import { Footer } from "./Footer";
import { Reveal } from "./Reveal";
import { SectionLabel } from "./SectionLabel";
import { code, GRID, MAIN_COL, PAD } from "./type";

const i = chapters.findIndex((c) => c.id === "contact");
const [github, linkedin] = person.links;

const strip = [
  { k: "Email", v: person.email, href: `mailto:${person.email}` },
  { k: github?.label ?? "", v: github?.text ?? "", href: github?.href },
  { k: linkedin?.label ?? "", v: linkedin?.text ?? "", href: linkedin?.href },
  { k: "Location", v: person.city },
];

const table = [
  { k: "Education", v: `${education.school}. ${education.degree}. ${education.detail}.` },
  ...skills,
];

/** Email, a contact strip, the CV table, and the name again at the foot. */
export function Contact() {
  return (
    <section id="contact" aria-labelledby="contact-title" className="relative pt-[10vh]">
      <div className={PAD}>
        <Reveal>
          <SectionLabel n={code(i)}>{chapters[i]?.label ?? ""}</SectionLabel>
          <h2 id="contact-title" className="sr-only">
            {chapters[i]?.label}
          </h2>
        </Reveal>
        <Reveal className="mt-10 md:mt-14">
          <a
            href={`mailto:${person.email}`}
            className="link t-title inline-block break-all"
            style={{ fontSize: "clamp(1.6rem, 5.6vw, 5.5rem)" }}
          >
            {person.email}
          </a>
        </Reveal>

        <Reveal each className="mt-[14vh] grid grid-cols-2 border-line border-t md:grid-cols-4">
          {strip.map((s) => (
            <dl
              key={s.k}
              className="border-line border-b py-4 even:pl-4 md:border-l md:px-5 md:py-5 md:first:border-l-0 md:first:pl-0"
            >
              <dt className="t-label text-mute">{s.k}</dt>
              <dd className="mt-1.5 break-words">
                {s.href ? (
                  <a
                    href={s.href}
                    className="link"
                    {...(s.href.startsWith("http") ? { target: "_blank", rel: "noreferrer" } : {})}
                  >
                    {s.v}
                  </a>
                ) : (
                  s.v
                )}
              </dd>
            </dl>
          ))}
        </Reveal>

        <Reveal select="tr" className={`mt-[14vh] ${GRID}`}>
          <table className={`w-full border-collapse text-left ${MAIN_COL}`}>
            <tbody>
              {table.map((r) => (
                <tr
                  key={r.k}
                  className="flex flex-col gap-1 border-line border-t py-4 md:table-row md:py-0"
                >
                  <th
                    scope="row"
                    className="t-label align-baseline font-[300] text-mute md:w-[11rem] md:py-4"
                  >
                    {r.k}
                  </th>
                  <td className="align-baseline md:py-4">{r.v}</td>
                </tr>
              ))}
              <tr aria-hidden className="border-line border-t" />
            </tbody>
          </table>
        </Reveal>
      </div>

      <Footer />
    </section>
  );
}
