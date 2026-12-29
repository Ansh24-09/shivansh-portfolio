import { profile } from "@/content/projects";
import { Portrait } from "./Portrait";

export function About() {
  const { lookingFor } = profile;
  return (
    <section id="about" className="border-t border-line py-[clamp(56px,8vw,112px)]" aria-labelledby="about-title">
      <div className="wrap">
        <div className="grid items-center gap-x-[clamp(32px,5vw,80px)] gap-y-10 md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
          <Portrait />
          <div>
            <h2 id="about-title" className="display text-[clamp(34px,5vw,68px)]">
              About me
            </h2>
            <div className="mt-6 grid max-w-[60ch] gap-4 text-lg">
              {profile.story.map((p) => (
                <p key={p}>{p}</p>
              ))}
            </div>
            {lookingFor && (
              <div className="mt-8 max-w-[60ch] border-t border-line pt-6">
                <p className="display text-[clamp(24px,2.4vw,34px)] leading-[1.15] text-peach">{lookingFor}</p>
                <div className="mt-5 flex flex-wrap gap-3">
                  <a className="btn btn-on" href="#contact">
                    Get in touch
                  </a>
                  <a className="btn" href={profile.resume} download>
                    Download resume (PDF)
                  </a>
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="mt-[clamp(48px,6vw,88px)] grid gap-10 border-t border-line pt-10 md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] md:gap-x-[clamp(32px,5vw,80px)]">
          <div>
            <h3 className="display text-[clamp(24px,2.4vw,34px)]">Education</h3>
            <p className="mt-5 text-xl font-semibold">{profile.degree}</p>
            <p>{profile.school}</p>
            <p>{profile.progress}</p>
            <p className="text-muted">
              {profile.years}, CGPA {profile.cgpa}
            </p>
          </div>
          <div>
            <h3 className="display text-[clamp(24px,2.4vw,34px)]">Certificates and training</h3>
            <ul className="mt-5 grid gap-x-8 gap-y-5 lg:grid-cols-2">
              {profile.certificates.map((c) => (
                <li key={c.name}>
                  <p className="text-xl font-semibold">{c.name}</p>
                  <p className="text-muted">{c.detail}</p>
                  <a className="link inline-flex min-h-11 items-center" href={c.href}>
                    <span>
                      View certificate<span className="sr-only">: {c.name}</span>
                      {c.href.endsWith(".pdf") ? " (PDF)" : " on Coursera"}
                    </span>
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}
