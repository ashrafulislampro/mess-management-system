import Link from "next/link";
import { siteConfig } from "@/lib/site-config";
import CurrentYear from "./CurrentYear";

export default function Footer() {
  return (
    <footer className="border-t border-slate-200 bg-slate-50">
      <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 px-4 py-8 text-sm text-slate-600 sm:flex-row">
        <p>
          © <CurrentYear /> {siteConfig.name}. Developed by{" "}
          <span className="font-semibold text-slate-800">{siteConfig.creator.brand}</span>
        </p>
        <nav className="flex gap-5">
          <Link href="/#features" className="hover:text-emerald-700">Features</Link>
          <Link href="/#pricing" className="hover:text-emerald-700">Pricing</Link>
          <Link href="/login" className="hover:text-emerald-700">Login</Link>
          <Link href="/register" className="hover:text-emerald-700">Register</Link>
        </nav>
      </div>
    </footer>
  );
}
