import Link from "next/link";

const links = [
  ["Projects", "/#work"],
  ["Skills", "/#skills"],
  ["About", "/#about"],
  ["Contact", "/#contact"],
];

export function Nav({ name }: { name: string }) {
  return (
    <header className="site-header fixed inset-x-0 top-0 z-20 bg-bg/90">
      <nav aria-label="Main" className="wrap flex min-h-16 items-center justify-between gap-3">
        <Link href="/" className="display hidden text-xl sm:block">
          {name}
        </Link>
        <ul className="flex w-full justify-between sm:w-auto sm:gap-7">
          {links.map(([label, href]) => (
            <li key={href}>
              <Link className="inline-flex min-h-11 items-center hover:text-ember" href={href}>
                {label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </header>
  );
}
