export function TabIcon({ index, active }: { index: number; active: boolean }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor">
      {index === 0 && (
        <>
          <circle cx="12" cy="12" r={active ? 12 : 11} fill={active ? "var(--blue)" : "none"} stroke="none" />
          {!active && <circle cx="12" cy="12" r="11" />}
          <path fill="white" stroke="none" d="m11.4 5.9 3-1-.65 3.2h2.1l-.46 2.1H13.3l-1.17 5.33c-.31 1.49.6 1.66 2.15 1.18l-.49 2.14c-3.04 1-5.27-.05-4.58-3.48l1.14-5.17H8.6l.46-2.1h1.84Z" />
          <path fill="white" stroke="none" d="M20.4 0 21.5 2.3 24 3.4l-2.5 1.1-1.1 2.4-1.1-2.4-2.5-1.1 2.5-1.1Z" />
        </>
      )}
      {index === 1 && <path d="M6 22V3.5L7.4 2h9.2L18 3.5V22l-6-4.8L6 22Z" fill={active ? "currentColor" : "none"} />}
      {index === 2 && (
        <g className="paperTickets">
          <path d="m17.5 4 5 1-2.9 14.9-2.4 1.6-4.5-.8" />
          <g transform="rotate(-12 10 11)">
            <path d="M3.5 2.1h13.8v15.2L15 19.6H3.5Z" />
            <path d="M6.2 6.5h8.2v5.2H6.2Z M6.2 14.3h6.6 M8 9.1h4.6" />
          </g>
        </g>
      )}
      {index === 3 && (
        <g className="profileOutline">
          <circle cx="12" cy="12" r="10.5" />
          <circle cx="12" cy="11" r="3.5" />
          <path d="m4.8 19.5 1.6-1.9h11.2l1.6 1.9" />
        </g>
      )}
    </svg>
  );
}
