interface ImagePreviewProps {
  src: string;
  filename?: string;
  fileSize?: number;
  onRemove?: () => void;
  className?: string;
}

export default function ImagePreview({ src, filename, fileSize, onRemove, className = '' }: ImagePreviewProps) {
  function formatSize(bytes: number): string {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  }

  return (
    <div className={`relative inline-block ${className}`}>
      <img src={src} alt={filename || 'Preview'} className="max-h-48 rounded-lg mx-auto" />
      {(filename || fileSize != null) && (
        <div className="mt-2 text-center">
          {filename && <p className="text-sm text-white truncate max-w-xs">{filename}</p>}
          {fileSize != null && <p className="text-xs text-muted">{formatSize(fileSize)}</p>}
        </div>
      )}
      {onRemove && (
        <button
          onClick={onRemove}
          className="absolute -top-2 -right-2 w-6 h-6 bg-danger rounded-full flex items-center justify-center text-white text-xs hover:bg-red-600 transition-colors"
          title="Remove"
        >
          ✕
        </button>
      )}
    </div>
  );
}
