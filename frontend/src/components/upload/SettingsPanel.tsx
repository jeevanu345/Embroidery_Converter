import { Dispatch, SetStateAction } from 'react';

export interface DigitizeSettings {
  fabric_type: string;
  stitch_density: number;
  max_colors: number;
  pull_compensation_mm: number;
  underlay_enabled: boolean;
}

interface SettingsPanelProps {
  settings: DigitizeSettings;
  onChange: Dispatch<SetStateAction<DigitizeSettings>>;
}

const fabricOptions = [
  { value: 'cotton', label: 'Cotton' },
  { value: 'polyester', label: 'Polyester' },
  { value: 'denim', label: 'Denim' },
  { value: 'leather', label: 'Leather' },
  { value: 'silk', label: 'Silk' },
  { value: 'knit', label: 'Knit' },
  { value: 'twill', label: 'Twill' },
];

export default function SettingsPanel({ settings, onChange }: SettingsPanelProps) {
  return (
    <details className="bg-surface border border-border-subtle rounded-xl p-4 group">
      <summary className="font-medium cursor-pointer text-sm list-none flex items-center gap-2">
        <span className="text-muted group-open:rotate-90 transition-transform text-xs">▶</span>
        Digitization Settings
      </summary>
      <div className="mt-4 space-y-4">
        <div>
          <label className="block text-xs text-muted mb-1.5">Fabric Type</label>
          <select
            value={settings.fabric_type}
            onChange={(e) => onChange({ ...settings, fabric_type: e.target.value })}
            className="w-full bg-elevated border border-border-subtle rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:border-accent"
          >
            {fabricOptions.map((opt) => (
              <option key={opt.value} value={opt.value}>{opt.label}</option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs text-muted mb-1.5">
            Stitch Density: {settings.stitch_density.toFixed(1)}
          </label>
          <input
            type="range"
            min={3}
            max={6}
            step={0.1}
            value={settings.stitch_density}
            onChange={(e) => onChange({ ...settings, stitch_density: parseFloat(e.target.value) })}
            className="w-full accent-accent"
          />
        </div>

        <div>
          <label className="block text-xs text-muted mb-1.5">
            Max Colors: {settings.max_colors}
          </label>
          <input
            type="range"
            min={1}
            max={16}
            step={1}
            value={settings.max_colors}
            onChange={(e) => onChange({ ...settings, max_colors: parseInt(e.target.value) })}
            className="w-full accent-accent"
          />
        </div>

        <div>
          <label className="block text-xs text-muted mb-1.5">
            Pull Compensation: {settings.pull_compensation_mm.toFixed(2)}mm
          </label>
          <input
            type="range"
            min={0}
            max={0.5}
            step={0.05}
            value={settings.pull_compensation_mm}
            onChange={(e) => onChange({ ...settings, pull_compensation_mm: parseFloat(e.target.value) })}
            className="w-full accent-accent"
          />
        </div>

        <label className="flex items-center gap-2 text-sm cursor-pointer">
          <input
            type="checkbox"
            checked={settings.underlay_enabled}
            onChange={(e) => onChange({ ...settings, underlay_enabled: e.target.checked })}
            className="accent-accent rounded"
          />
          Enable Underlay
        </label>
      </div>
    </details>
  );
}
