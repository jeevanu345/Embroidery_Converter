import { useState, useRef, DragEvent, ChangeEvent, useEffect } from 'react';
import type { Job } from '@/types';
import { apiPost, apiGet } from '@/api/client';

type PageState = 'upload' | 'processing' | 'complete';

interface ProgressData {
  stage: string;
  progress: number;
  message: string;
}

export default function DigitizePage() {
  const [state, setState] = useState<PageState>('upload');
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState<ProgressData | null>(null);
  const [result, setResult] = useState<Job | null>(null);
  const [error, setError] = useState('');
  const [settings, setSettings] = useState({
    fabric_type: 'cotton',
    stitch_density: 4.0,
    max_colors: 8,
    pull_compensation_mm: 0.2,
    underlay_enabled: true,
  });
  const fileInputRef = useRef<HTMLInputElement>(null);
  const evtSourceRef = useRef<EventSource | null>(null);

  function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (f) {
      if (!['image/png', 'image/jpeg'].includes(f.type)) {
        setError('Only PNG and JPEG images are supported');
        return;
      }
      if (f.size > 15 * 1024 * 1024) {
        setError('File must be under 15MB');
        return;
      }
      setError('');
      setFile(f);
      if (preview) {
        URL.revokeObjectURL(preview);
      }
      setPreview(URL.createObjectURL(f));
    }
  }

  function handleDrop(e: DragEvent) {
    e.preventDefault();
    const f = e.dataTransfer.files[0];
    if (f) {
      if (!['image/png', 'image/jpeg'].includes(f.type)) {
        setError('Only PNG and JPEG images are supported');
        return;
      }
      setError('');
      setFile(f);
      if (preview) {
        URL.revokeObjectURL(preview);
      }
      setPreview(URL.createObjectURL(f));
    }
  }

  async function handleDigitize() {
    if (!file) return;
    setUploading(true);
    setError('');
    setState('processing');

    const formData = new FormData();
    formData.append('image', file);
    formData.append('settings', JSON.stringify(settings));

    try {
      const data = await apiPost<{ jobId: string; status: string }>('/jobs/', formData);

      // Start SSE
      const evtSource = new EventSource(`/api/jobs/${data.jobId}/stream`, { withCredentials: true });
      evtSourceRef.current = evtSource;

      evtSource.onmessage = (event) => {
        try {
          const d = JSON.parse(event.data);
          if (d.type === 'result') {
            setResult(d as unknown as Job);
            setState('complete');
            evtSource.close();
          } else if (d.type === 'error') {
            setError(d.message || 'Processing failed');
            setState('upload');
            evtSource.close();
          } else {
            setProgress({ stage: d.stage || '', progress: d.progress || 0, message: d.message || '' });
          }
        } catch {}
      };

      evtSource.onerror = () => {
        evtSource.close();
      };
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { error?: { message?: string } } } })?.response?.data?.error?.message;
      setError(msg || 'Failed to start digitization');
      setState('upload');
    } finally {
      setUploading(false);
    }
  }

  function handleReset() {
    evtSourceRef.current?.close();
    setState('upload');
    setFile(null);
    if (preview) {
      URL.revokeObjectURL(preview);
    }
    setPreview(null);
    setResult(null);
    setProgress(null);
    setError('');
  }

  useEffect(() => {
    return () => {
      if (preview) {
        URL.revokeObjectURL(preview);
      }
    };
  }, [preview]);

  return (
    <div className="max-w-3xl mx-auto">
      <h1 className="font-display font-bold text-2xl mb-6">New Design</h1>

      {error && (
        <div className="bg-danger/10 text-danger border border-danger/20 rounded-lg p-3 text-sm mb-4">{error}</div>
      )}

      {state === 'upload' && (
        <div className="space-y-6">
          {/* Drop Zone */}
          <div
            onDrop={handleDrop}
            onDragOver={(e) => e.preventDefault()}
            onClick={() => fileInputRef.current?.click()}
            className={`border-2 border-dashed rounded-2xl p-12 text-center cursor-pointer transition-colors min-h-[300px] flex flex-col items-center justify-center ${
              preview ? 'border-accent/50 bg-surface' : 'border-border-subtle hover:border-accent/50 hover:bg-surface'
            }`}
          >
            <input ref={fileInputRef} type="file" accept="image/png,image/jpeg" onChange={handleFileChange} className="hidden" />
            {preview ? (
              <div className="space-y-4">
                <img src={preview} alt="Preview" className="max-h-48 rounded-lg mx-auto" />
                <p className="text-sm text-muted">{file?.name} ({(file!.size / 1024 / 1024).toFixed(1)} MB)</p>
              </div>
            ) : (
              <div>
                <div className="text-5xl mb-4">🖼️</div>
                <p className="text-lg font-medium mb-1">Drop your design here</p>
                <p className="text-sm text-muted">or click to browse — PNG or JPEG, max 15MB</p>
              </div>
            )}
          </div>

          {/* Settings */}
          <details className="bg-surface border border-border-subtle rounded-xl p-4">
            <summary className="font-medium cursor-pointer text-sm">Digitization Settings</summary>
            <div className="mt-4 space-y-4">
              <div>
                <label className="block text-xs text-muted mb-1">Fabric Type</label>
                <select value={settings.fabric_type} onChange={(e) => setSettings({ ...settings, fabric_type: e.target.value })} className="w-full bg-elevated border border-border-subtle rounded-lg px-3 py-2 text-white text-sm">
                  <option value="cotton">Cotton</option>
                  <option value="polyester">Polyester</option>
                  <option value="denim">Denim</option>
                  <option value="leather">Leather</option>
                  <option value="silk">Silk</option>
                </select>
              </div>
              <div>
                <label className="block text-xs text-muted mb-1">Stitch Density: {settings.stitch_density.toFixed(1)}</label>
                <input type="range" min={3} max={6} step={0.1} value={settings.stitch_density} onChange={(e) => setSettings({ ...settings, stitch_density: parseFloat(e.target.value) })} className="w-full accent-accent" />
              </div>
              <div>
                <label className="block text-xs text-muted mb-1">Max Colors: {settings.max_colors}</label>
                <input type="range" min={1} max={16} step={1} value={settings.max_colors} onChange={(e) => setSettings({ ...settings, max_colors: parseInt(e.target.value) })} className="w-full accent-accent" />
              </div>
              <div>
                <label className="block text-xs text-muted mb-1">Pull Compensation: {settings.pull_compensation_mm.toFixed(1)}mm</label>
                <input type="range" min={0} max={0.5} step={0.05} value={settings.pull_compensation_mm} onChange={(e) => setSettings({ ...settings, pull_compensation_mm: parseFloat(e.target.value) })} className="w-full accent-accent" />
              </div>
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={settings.underlay_enabled} onChange={(e) => setSettings({ ...settings, underlay_enabled: e.target.checked })} className="accent-accent" />
                Enable Underlay
              </label>
            </div>
          </details>

          <button onClick={handleDigitize} disabled={!file || uploading} className="w-full bg-accent hover:bg-accent-light text-black font-semibold rounded-xl py-3 transition-colors disabled:opacity-50 text-lg">
            Digitize Now
          </button>
        </div>
      )}

      {state === 'processing' && (
        <div className="space-y-6">
          {preview && <img src={preview} alt="Design" className="max-h-48 rounded-xl mx-auto" />}
          <div className="bg-surface border border-border-subtle rounded-xl p-6">
            <div className="w-full h-3 bg-elevated rounded-full overflow-hidden mb-3">
              <div className="h-full bg-accent rounded-full transition-all duration-300 animate-pulse" style={{ width: `${progress?.progress || 2}%` }} />
            </div>
            <p className="text-sm font-medium text-accent">{progress?.stage || 'Initializing...'}</p>
            <p className="text-xs text-muted mt-1">{progress?.message || 'Connecting to AI digitizer...'}</p>
            {progress?.progress !== undefined && (
              <p className="text-xs text-muted mt-1">{progress.progress}%</p>
            )}
          </div>
          <button onClick={handleReset} className="text-sm text-muted hover:text-white border border-border-subtle rounded-lg px-4 py-2">
            Cancel
          </button>
        </div>
      )}

      {state === 'complete' && result && (
        <div className="space-y-6">
          <div className="bg-surface border border-border-subtle rounded-xl p-6">
            <h2 className="font-display font-bold text-lg mb-4 text-success">✓ Digitization Complete</h2>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              <div className="bg-elevated rounded-lg p-3 text-center">
                <p className="text-2xl font-bold text-accent">{result.stitch_count?.toLocaleString() || '—'}</p>
                <p className="text-xs text-muted mt-1">Stitches</p>
              </div>
              <div className="bg-elevated rounded-lg p-3 text-center">
                <p className="text-2xl font-bold text-accent">{result.thread_colors?.length || '—'}</p>
                <p className="text-xs text-muted mt-1">Colors</p>
              </div>
              <div className="bg-elevated rounded-lg p-3 text-center">
                <p className="text-2xl font-bold text-accent">{result.estimated_sew_time_minutes ? `${Math.floor(result.estimated_sew_time_minutes / 60)}h ${Math.round(result.estimated_sew_time_minutes % 60)}m` : '—'}</p>
                <p className="text-xs text-muted mt-1">Sew Time</p>
              </div>
              <div className="bg-elevated rounded-lg p-3 text-center">
                <p className="text-2xl font-bold text-accent">{result.processing_time_ms ? `${(result.processing_time_ms / 1000).toFixed(1)}s` : '—'}</p>
                <p className="text-xs text-muted mt-1">Process Time</p>
              </div>
            </div>

            {result.thread_colors && result.thread_colors.length > 0 && (
              <div className="mt-4">
                <p className="text-sm text-muted mb-2">Thread Colors</p>
                <div className="flex gap-2 flex-wrap">
                  {result.thread_colors.map((tc, i) => (
                    <div key={i} className="flex items-center gap-2 bg-elevated rounded-lg px-3 py-2">
                      <div className="w-4 h-4 rounded-full border border-border-subtle" style={{ backgroundColor: tc.hex }} />
                      <span className="text-xs">{tc.hex}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="flex gap-3">
            <button onClick={async () => {
              try {
                const data = await apiGet<{ url: string; filename: string }>(`/jobs/${result.id}/download`);
                const a = document.createElement('a');
                a.href = data.url;
                a.download = data.filename;
                a.click();
              } catch {}
            }} className="flex-1 bg-accent hover:bg-accent-light text-black font-semibold rounded-xl py-3 transition-colors">
              Download DST File
            </button>
            <button onClick={handleReset} className="px-6 border border-border-subtle rounded-xl py-3 text-sm text-muted hover:text-white transition-colors">
              New Design
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
