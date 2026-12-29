/** The SkillBridge mark: skills as planks rising to a goal star. The browser tab icon in index.html is a simpler drawing, made for 16px. */
export default function Logo({ className = 'size-8' }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 64 64" className={`shrink-0 ${className}`}>
      <rect width="64" height="64" rx="15" fill="#0369a1" />
      <g fill="#fff">
        <rect x="8" y="43" width="15" height="10" rx="3" />
        <rect x="24.5" y="33" width="15" height="10" rx="3" />
        <rect x="41" y="23" width="15" height="10" rx="3" />
      </g>
      <path d="M48.5 4.5Q49.8 11.2 56.5 12.5Q49.8 13.8 48.5 20.5Q47.2 13.8 40.5 12.5Q47.2 11.2 48.5 4.5Z" fill="#bae6fd" />
    </svg>
  )
}
