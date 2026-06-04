import type { ThreadColor } from '@/types';

interface ThreadSwatchProps {
  colors: ThreadColor[];
  maxDisplay?: number;
}

export default function ThreadSwatch({ colors, maxDisplay = 6 }: ThreadSwatchProps) {
  const visible = colors.slice(0, maxDisplay);
  const remaining = colors.length - maxDisplay;

  return (
    <div className="flex items-center gap-1">
      {visible.map((tc, i) => (
        <div
          key={i}
          className="w-5 h-5 rounded-full border border-border-subtle"
          style={{ backgroundColor: tc.hex }}
          title={`${tc.name || tc.hex} (${Math.round(tc.pixel_percentage)}%)`}
        />
      ))}
      {remaining > 0 && (
        <span className="text-xs text-muted ml-1">+{remaining}</span>
      )}
    </div>
  );
}
