import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Bars } from "@/components/Bars";
import { CountUp } from "@/components/CountUp";
import { Demo } from "@/components/Demo";
import { MorphTitle } from "@/components/MorphTitle";
import { PageFade } from "@/components/PageFade";
import { projects } from "@/content/projects";

export const dynamicParams = false;

export function generateStaticParams() {
  return projects.map(({ slug }) => ({ slug }));
}

export async function generateMetadata({ params }: PageProps<"/work/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const p = projects.find((x) => x.slug === slug);
  return p ? { title: p.name, description: p.summary } : {};
}

export default async function Work({ params }: PageProps<"/work/[slug]">) {
  const { slug } = await params;
  const at = projects.findIndex((x) => x.slug === slug);
  if (at < 0) notFound();
  const p = projects[at];
  const next = projects[(at + 1) % projects.length];
  const h2 = "display text-[clamp(28px,3.4vw,46px)]";

  return (
    <PageFade>
      <article>
        <header className="wrap grid gap-10 pt-[clamp(88px,10vw,136px)] pb-[clamp(48px,6vw,88px)] lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:items-end">
          <div>
            <Link className="link inline-flex min-h-11 items-center" href={`/#${p.slug}-title`}>
              All projects
            </Link>
            <p className="mt-4 text-lg text-muted">{p.name}</p>
            <MorphTitle slug={p.slug}>
              <h1 className="display mt-3 max-w-[8em] text-[clamp(38px,6vw,84px)]">{p.title}</h1>
            </MorphTitle>
            <p className="mt-6 max-w-[58ch] text-xl">{p.summary}</p>
            <p className="mt-6 text-muted">{p.stack.join(", ")}</p>
            <a className="btn btn-on mt-8" href={p.repo}>
              Code on GitHub
            </a>
          </div>
          <Bars chart={p.chart} />
        </header>

        <div className="wrap">
          <Demo slug={p.slug} />
        </div>

        <section className="wrap py-[clamp(56px,8vw,112px)]">
          <h2 className={h2}>How it works</h2>
          <ol className="mt-8 grid gap-x-12 gap-y-8 md:grid-cols-2">
            {p.how.map((s) => (
              <li key={s.title} className="border-t border-line pt-5">
                <h3 className="text-xl font-semibold text-peach">{s.title}</h3>
                <p className="mt-2 max-w-[62ch]">{s.body}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="border-t border-line">
          <div className="wrap py-[clamp(56px,8vw,112px)]">
            <h2 className={h2}>Results</h2>
            <ul className="mt-8 grid gap-10 md:grid-cols-3">
              {p.results.map((r) => (
                <li key={r.figure}>
                  <p className="display text-[clamp(40px,5vw,68px)] text-ember">
                    <CountUp text={r.figure} />
                  </p>
                  <p className="mt-3 max-w-[44ch]">{r.body}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="bg-cool text-bg">
          <div className="wrap py-[clamp(56px,8vw,112px)]">
            <h2 className={h2}>Where it lost</h2>
            <ul className="mt-8 grid gap-x-12 gap-y-8 md:grid-cols-2">
              {p.lost.map((l) => (
                <li key={l.title} className="border-t-2 border-bg pt-5">
                  <h3 className="text-xl font-bold">{l.title}</h3>
                  <p className="mt-2 max-w-[62ch]">{l.body}</p>
                </li>
              ))}
            </ul>
            <p className="mt-10 max-w-[70ch] font-medium">{p.limits}</p>
          </div>
        </section>

        <Link href={`/work/${next.slug}`} className="group block border-t border-line">
          <span className="wrap block py-[clamp(48px,6vw,88px)]">
            <span className="block text-lg text-muted">Next project: {next.name}</span>
            <MorphTitle slug={next.slug}>
              <span className="display mt-2 block max-w-[8em] text-balance text-[clamp(28px,4vw,56px)] transition-colors group-hover:text-ember">
                {next.title}
              </span>
            </MorphTitle>
          </span>
        </Link>
      </article>
    </PageFade>
  );
}
