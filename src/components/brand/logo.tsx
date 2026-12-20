import Link from "next/link";

export function Logo({ href = "/" }: { href?: string }) {
  return (
    <Link href={href} className="inline-flex items-center gap-2 font-bold tracking-tight">
      <span aria-hidden className="grid size-8 place-items-center rounded-lg bg-accent text-accent-fg">
        <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor">
          <path d="M12 2 4 5v6c0 5 3.4 9.6 8 11 4.6-1.4 8-6 8-11V5l-8-3Zm0 4.2 4 1.5V11c0 3-1.8 5.8-4 6.9-2.2-1.1-4-3.9-4-6.9V7.7l4-1.5Z" />
        </svg>
      </span>
      <span>
        Lonca<span className="text-accent">Online</span>
      </span>
    </Link>
  );
}
