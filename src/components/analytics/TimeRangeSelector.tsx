interface TimeRangeSelectorProps {
  value: string;
  onChange: (value: string) => void;
}

const OPTIONS = [
  { value: "7", label: "7d" },
  { value: "30", label: "30d" },
  { value: "90", label: "90d" },
  { value: "-1", label: "All time" },
];

export function TimeRangeSelector({ value, onChange }: TimeRangeSelectorProps) {
  return (
    <select
      className="rounded-md border border-border bg-card px-3 py-1.5 text-sm text-foreground"
      value={value}
      onChange={(e) => onChange(e.target.value)}
    >
      {OPTIONS.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  );
}
