import Link from "next/link";

export function BrandLogo({ href = "/" }: { href?: string }) {
  return (
    <Link
      href={href}
      className="inline-flex items-center gap-2.5 font-bold tracking-tight text-[#1f2421] hover:opacity-90"
    >
      <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#5d7f61]/30 bg-[#e9f0ea] text-[#5d7f61] shadow-xs">
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
          xmlns="http://www.w3.org/2000/svg"
        >
          <rect
            x="4"
            y="3"
            width="16"
            height="18"
            rx="3"
            fill="#ffffff"
            stroke="#5d7f61"
            strokeWidth="1.8"
          />
          <path d="M8 8.5H16" stroke="#5d7f61" strokeWidth="1.8" strokeLinecap="round" />
          <path d="M8 12.5H16" stroke="#d96b52" strokeWidth="1.8" strokeLinecap="round" />
          <rect x="8" y="15.5" width="5.5" height="2.2" rx="1" fill="#ffef9f" />
        </svg>
      </span>
      <span className="text-lg">Sheetify</span>
    </Link>
  );
}
