import Link from "next/link";

export default function NotFound() {
  return (
    <div className="wrap grid min-h-[80svh] content-center justify-items-start gap-6 pt-24">
      <h1 className="display text-[clamp(38px,6vw,84px)]">This page doesn&apos;t exist</h1>
      <Link className="btn btn-on" href="/">
        Go to the home page
      </Link>
    </div>
  );
}
