import Link from "next/link";
import type { Project } from "@/content/projects";
import { CountUp } from "./CountUp";
import { Demo } from "./Demo";
import { MorphTitle } from "./MorphTitle";
import { ResultStage } from "./ResultStage";

export function ProjectBand({ project: p, flip }: { project: Project; flip: boolean }) {
  return (
    <article id={p.slug} className="border-t border-line py-[clamp(56px,8vw,120px)]">
      <ResultStage chart={p.chart} />
      <div
        className={`wrap grid items-center gap-x-[clamp(32px,5vw,80px)] gap-y-10 ${
          flip ? "lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]" : "lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]"
        }`}
      >
        <div className={`rise ${flip ? "lg:order-2" : ""}`}>
          <p className="text-lg text-muted">{p.name}</p>
          <MorphTitle slug={p.slug}>
            <h3 id={`${p.slug}-title`} className="display mt-2 max-w-[8em] text-[clamp(30px,3.6vw,50px)]">
              {p.title}
            </h3>
          </MorphTitle>
          <p className="mt-5 max-w-[56ch] text-lg">{p.summary}</p>
          <p className="mt-8">
            <span className="display block text-[clamp(56px,7vw,104px)] text-ember">
              <CountUp text={p.headline.value} />
            </span>
            <span className="mt-2 block max-w-[44ch]">{p.headline.label}</span>
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3">
            <Link className="btn btn-on" href={`/work/${p.slug}`}>
              <span>
                Read how it works<span className="sr-only">: {p.name}</span>
              </span>
            </Link>
            <a className="link inline-flex min-h-11 items-center" href={p.repo}>
              <span>
                Code<span className="sr-only"> for {p.name}</span> on GitHub
              </span>
            </a>
          </div>
        </div>
        <div className={flip ? "lg:order-1" : ""}>
          <Demo slug={p.slug} />
        </div>
      </div>
    </article>
  );
}
