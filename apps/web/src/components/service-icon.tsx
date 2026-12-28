// Icones de traco proprios (sem emoji), no tom salvia do site.
const ICONS: Record<string, React.ReactNode> = {
  musicoterapia: <><path d="M3.5 11L12 4l8.5 7" /><path d="M5.5 9.5V20h13V9.5" /><path d="M12 13.2c-1-1-2.8-.4-2.8 1 0 1.6 2.8 3.3 2.8 3.3s2.8-1.7 2.8-3.3c0-1.4-1.8-2-2.8-1z" /></>,
  "iniciacao-musical": <><path d="M9 18V6l10-2v12" /><circle cx="6.5" cy="18" r="2.5" /><circle cx="16.5" cy="16" r="2.5" /><path d="M9 10l10-2" /></>,
  aba: <><path d="M4 20V4M4 20h16" /><path d="M7.5 15l3.5-4 3 2.5L19 7" /><path d="M15.5 7H19v3.5" /></>,
  "coro-terapeutico": <><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M8.5 21h7" /></>,
  supervisao: <><circle cx="9" cy="8" r="3.2" /><path d="M3 19.5c.6-3.3 3-5.3 6-5.3s5.4 2 6 5.3" /><path d="M15.5 9.5l2 2 4-4.5" /></>,
  consultoria: <><path d="M4 5.5h16v10H11l-4.5 4v-4H4z" /><path d="M8 9.2h8M8 12h5" /></>,
};

export function ServiceIcon({ name, className = "h-7 w-7" }: { name: string; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      {ICONS[name]}
    </svg>
  );
}
