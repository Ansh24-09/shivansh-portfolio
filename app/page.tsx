import { BarField } from "@/components/BarField";
import { Hero } from "@/components/Hero";
import { ProjectBand } from "@/components/ProjectBand";
import { Skills } from "@/components/Skills";
import { TiltCard } from "@/components/TiltCard";
import { more, profile, projects, skills } from "@/content/projects";

const words = profile.name.split(" ");

export default function Home() {
  return (
    <>
      <BarField />
      <Hero words={words} intro={profile.intro} />

      <section id="work" aria-labelledby="work-title">
        <div className="wrap py-[clamp(56px,7vw,96px)]">
          <h2 id="work-title" className="display text-[clamp(34px,5vw,68px)]">
            Four systems, each with a demo you can use
          </h2>
        </div>
        {projects.map((p, i) => (
          <ProjectBand key={p.slug} project={p} flip={i % 2 === 1} />
        ))}
      </section>

      <section className="border-t border-line py-[clamp(56px,8vw,112px)]" aria-labelledby="more-title">
        <div className="wrap">
          <h2 id="more-title" className="display text-[clamp(28px,3.4vw,46px)]">
            Smaller projects and open source
          </h2>
          <ul className="mt-8 grid gap-5 md:grid-cols-2">
            {more.map((m) => (
              <li key={m.name}>
                <TiltCard href={m.repo}>
                  <h3 className="display text-2xl text-peach">{m.name}</h3>
                  <p className="mt-3">{m.body}</p>
                </TiltCard>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section id="skills" className="border-t border-line py-[clamp(56px,8vw,112px)]" aria-labelledby="skills-title">
        <div className="wrap">
          <h2 id="skills-title" className="display text-[clamp(34px,5vw,68px)]">
            Skills
          </h2>
          <p className="mt-4 mb-6">Pick a project to see what went into it.</p>
          <Skills skills={skills} projects={projects.map(({ slug, name }) => ({ slug, name }))} />
        </div>
      </section>

      <section id="about" className="border-t border-line py-[clamp(56px,8vw,112px)]" aria-labelledby="about-title">
        <div className="wrap grid gap-10 md:grid-cols-2">
          <div>
            <h2 id="about-title" className="display text-[clamp(28px,3.4vw,46px)]">
              Education
            </h2>
            <p className="mt-5 text-xl font-semibold">{profile.degree}</p>
            <p>{profile.school}</p>
            <p className="text-muted">
              {profile.years}, CGPA {profile.cgpa}
            </p>
          </div>
          <div>
            <h2 className="display text-[clamp(28px,3.4vw,46px)]">Certificates and training</h2>
            <ul className="mt-5 grid gap-5">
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
      </section>
    </>
  );
}
