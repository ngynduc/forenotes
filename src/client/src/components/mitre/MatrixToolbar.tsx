import { EVIDENCE_SHADES } from "./TechniqueCard";

interface MatrixToolbarProps {
  onlyEvidence: boolean;
  onOnlyEvidenceChange: (value: boolean) => void;
}

export function MatrixToolbar({ onlyEvidence, onOnlyEvidenceChange }: MatrixToolbarProps) {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2">
      <span className="text-sm font-medium">MITRE ATT&CK Matrix</span>
      <label className="flex items-center gap-1.5 text-xs text-[var(--color-text-muted)]">
        <input type="checkbox" checked={onlyEvidence} onChange={(event) => onOnlyEvidenceChange(event.target.checked)} />
        Only techniques with evidence
      </label>
      <ul className="ml-auto flex items-center gap-2 text-[11px] text-[var(--color-text-muted)]" aria-label="Evidence legend">
        <li>Evidence:</li>
        <li className="flex items-center gap-1"><span className="h-3 w-3 rounded-sm border border-[var(--color-border)] bg-[var(--color-surface)]" />none</li>
        {EVIDENCE_SHADES.map((shade) => (
          <li key={shade.label} className="flex items-center gap-1">
            <span className="h-3 w-3 rounded-sm border border-[var(--color-border)]" style={{ background: `color-mix(in srgb, var(--color-primary) ${shade.percent}%, var(--color-surface))` }} />
            {shade.label}
          </li>
        ))}
      </ul>
    </div>
  );
}
