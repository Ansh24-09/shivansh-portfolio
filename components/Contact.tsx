import { profile } from "@/content/projects";
import { CopyEmail } from "./CopyEmail";

export function Contact() {
  return (
    <footer id="contact" className="bg-ember text-bg">
      <div className="wrap grid gap-8 py-[clamp(56px,8vw,112px)]">
        <h2 className="display text-[clamp(34px,5vw,68px)]">Let&apos;s talk.</h2>
        <a
          className="display inline-flex min-h-11 w-fit items-center max-w-full text-[clamp(19px,3.6vw,46px)] underline decoration-2 underline-offset-8 [overflow-wrap:anywhere]"
          href={`mailto:${profile.email}`}
        >
          {profile.email}
        </a>
        <div className="flex flex-wrap gap-3 [&_.btn]:border-bg [&_.btn]:text-bg [&_.btn:hover]:bg-bg [&_.btn:hover]:text-ink">
          <CopyEmail email={profile.email} />
          <a className="btn" href={profile.resume} download>
            Resume (PDF)
          </a>
          <a className="btn" href={profile.github}>
            GitHub
          </a>
          <a className="btn" href={profile.linkedin}>
            LinkedIn
          </a>
        </div>
        <p className="font-medium">
          {profile.name}, {profile.location}
        </p>
      </div>
    </footer>
  );
}
