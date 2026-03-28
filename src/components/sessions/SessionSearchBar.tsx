import { Input } from "@/components/ui/input";

interface SessionSearchBarProps {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
}

export function SessionSearchBar({ value, onChange, placeholder }: SessionSearchBarProps) {
  return (
    <Input
      type="search"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder ?? "Search sessions..."}
      className="w-full"
    />
  );
}
