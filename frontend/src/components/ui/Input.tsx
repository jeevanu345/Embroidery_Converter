import { InputHTMLAttributes, ReactNode } from 'react';

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  helperText?: string;
  error?: string;
  leftIcon?: ReactNode;
  rightIcon?: ReactNode;
}

export default function Input({
  label,
  helperText,
  error,
  leftIcon,
  rightIcon,
  className = '',
  id,
  ...props
}: InputProps) {
  const inputId = id || label?.toLowerCase().replace(/\s+/g, '-');

  return (
    <div className="w-full">
      {label && (
        <label htmlFor={inputId} className="block text-sm mb-1 text-muted">
          {label}
        </label>
      )}
      <div className="relative">
        {leftIcon && (
          <div className="absolute left-3 top-1/2 -translate-y-1/2 text-muted">{leftIcon}</div>
        )}
        <input
          id={inputId}
          className={`w-full bg-elevated border rounded-lg px-3 py-2 text-white placeholder:text-muted/50 focus:outline-none focus:border-accent transition-colors ${
            error ? 'border-danger' : 'border-border-subtle'
          } ${leftIcon ? 'pl-10' : ''} ${rightIcon ? 'pr-10' : ''} ${className}`}
          {...props}
        />
        {rightIcon && (
          <div className="absolute right-3 top-1/2 -translate-y-1/2 text-muted">{rightIcon}</div>
        )}
      </div>
      {error && <p className="text-xs text-danger mt-1">{error}</p>}
      {helperText && !error && <p className="text-xs text-muted mt-1">{helperText}</p>}
    </div>
  );
}
