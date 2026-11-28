// YupBuddy brand mark — cobalt tile, white speech bubble, acid-lime accent dot.
// Inline SVG so it stays sharp, inherits nothing it shouldn't, and costs no request.

export function LogoMark({ size = 34, className = '' }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      aria-hidden="true"
      focusable="false"
      className={className}
    >
      <rect width="32" height="32" rx="9" fill="#2457D6" />
      <path
        d="M10.5 7h11A3.5 3.5 0 0 1 25 10.5v6A3.5 3.5 0 0 1 21.5 20H15.8l-4.3 3.5A1 1 0 0 1 10 22.8V20a3.5 3.5 0 0 1-3.5-3.5v-6A3.5 3.5 0 0 1 10 7Z"
        fill="#FFFFFF"
      />
      <circle cx="12.6" cy="13.5" r="1.45" fill="#2457D6" />
      <circle cx="16.7" cy="13.5" r="1.45" fill="#2457D6" />
      <circle cx="20.8" cy="13.5" r="1.45" fill="#B9EF72" />
    </svg>
  )
}

export function Logo({ size = 34, tagline = true, invert = false }) {
  return (
    <span className="flex items-center gap-2.5">
      <LogoMark size={size} />
      <span className="flex flex-col leading-none">
        <span
          className={`font-display font-extrabold tracking-tight ${
            invert ? 'text-white' : 'text-ink dark:text-white'
          }`}
          style={{ fontSize: `${Math.round(size * 0.55)}px` }}
        >
          YupBuddy
        </span>
        {tagline && (
          <span
            className={`mt-1 text-[10px] font-extrabold uppercase tracking-[0.16em] ${
              invert ? 'text-white/60' : 'text-muted dark:text-cobalt-300'
            }`}
          >
            Language companion
          </span>
        )}
      </span>
    </span>
  )
}
