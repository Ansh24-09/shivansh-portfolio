import type { Metadata, Viewport } from "next";
import { Anybody, Hanken_Grotesk } from "next/font/google";
import { Glow } from "@/components/Glow";
import { Nav } from "@/components/Nav";
import { Contact } from "@/components/Contact";
import { profile } from "@/content/projects";
import "./globals.css";

const display = Anybody({ variable: "--font-anybody", subsets: ["latin"], axes: ["wdth"] });
const body = Hanken_Grotesk({ variable: "--font-body", subsets: ["latin"] });

const site = process.env.VERCEL_PROJECT_PRODUCTION_URL;

export const metadata: Metadata = {
  metadataBase: new URL(site ? `https://${site}` : "http://localhost:3000"),
  title: { default: profile.name, template: `%s | ${profile.name}` },
  description: profile.intro,
  openGraph: { title: profile.name, description: profile.intro, type: "website" },
  twitter: { card: "summary_large_image" },
};

export const viewport: Viewport = { themeColor: "#150c0e", colorScheme: "dark" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" data-scroll-behavior="smooth" className={`${display.variable} ${body.variable}`}>
      <body className="font-sans antialiased">
        <a href="#main" className="btn btn-on fixed top-2 left-2 z-30 -translate-y-20 focus:translate-y-0">
          Skip to content
        </a>
        <Glow />
        <Nav name={profile.name} />
        <main id="main">{children}</main>
        <Contact />
      </body>
    </html>
  );
}
