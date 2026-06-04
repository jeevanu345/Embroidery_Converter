import { useRef, useState, DragEvent, ChangeEvent, ReactNode } from 'react';

interface DropZoneProps {
  onFile: (file: File) => void;
  accept?: string;
  maxSizeMB?: number;
  children?: ReactNode;
}

export default function DropZone({
  onFile,
  accept = 'image/png,image/jpeg',
  maxSizeMB = 15,
  children,
}: DropZoneProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragActive, setDragActive] = useState(false);
  const [error, setError] = useState('');

  const acceptedTypes = accept.split(',');

  function validateFile(file: File): string | null {
    const ext = '.' + file.name.split('.').pop()?.toLowerCase();
    const mimeOk = acceptedTypes.some((t) => {
      if (t.startsWith('.')) return ext === t;
      return file.type === t;
    });
    if (!mimeOk) return `Unsupported file type. Accepted: ${accept}`;
    if (file.size > maxSizeMB * 1024 * 1024) return `File must be under ${maxSizeMB}MB`;
    return null;
  }

  function handleFile(file: File) {
    setError('');
    const err = validateFile(file);
    if (err) {
      setError(err);
      return;
    }
    onFile(file);
  }

  function handleChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (file) handleFile(file);
    if (inputRef.current) inputRef.current.value = '';
  }

  function handleDrop(e: DragEvent) {
    e.preventDefault();
    setDragActive(false);
    const file = e.dataTransfer.files[0];
    if (file) handleFile(file);
  }

  function handleDragOver(e: DragEvent) {
    e.preventDefault();
    setDragActive(true);
  }

  function handleDragLeave(e: DragEvent) {
    e.preventDefault();
    setDragActive(false);
  }

  return (
    <div>
      <div
        onDrop={handleDrop}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onClick={() => inputRef.current?.click()}
        className={`border-2 border-dashed rounded-2xl p-12 text-center cursor-pointer transition-colors min-h-[280px] flex flex-col items-center justify-center ${
          dragActive
            ? 'border-accent bg-accent/5'
            : 'border-border-subtle hover:border-accent/50 hover:bg-surface'
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          accept={accept}
          onChange={handleChange}
          className="hidden"
        />
        {children || (
          <>
            <div className="text-5xl mb-4">🖼️</div>
            <p className="text-lg font-medium mb-1">Drop your design here</p>
            <p className="text-sm text-muted">or click to browse — {accept.split(',').join(' or ')}, max {maxSizeMB}MB</p>
          </>
        )}
      </div>
      {error && (
        <p className="text-sm text-danger mt-2">{error}</p>
      )}
    </div>
  );
}
