'use client';

import { useRef, useState } from 'react';
import { ImagePlus, Loader2, Trash2, Upload } from 'lucide-react';
import { authedFetch } from '../lib/api';
import SmartImage from './SmartImage';

interface ImageUploadFieldProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  /** Drive app-properties folder label, e.g. "training-packages". */
  folder?: string;
  help?: string;
  onUploadState?: (busy: boolean) => void;
  disabled?: boolean;
}

/**
 * Image URL + upload control used across the admin. Uploads go through the
 * admin-only Drive route, but any external URL can still be pasted directly.
 */
export default function ImageUploadField({
  label,
  value,
  onChange,
  folder = 'site-content',
  help,
  onUploadState,
  disabled = false,
}: ImageUploadFieldProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    setError('');
    setUploading(true);
    onUploadState?.(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('folder', folder);
      const response = await authedFetch('/api/image-upload', {
        method: 'POST',
        body: formData,
      });
      const result = (await response.json().catch(() => ({}))) as {
        imageUrl?: string;
        error?: string;
      };
      if (!response.ok || !result.imageUrl) {
        throw new Error(result.error || 'Image upload failed.');
      }
      onChange(result.imageUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Image upload failed.');
    } finally {
      setUploading(false);
      onUploadState?.(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  return (
    <div>
      <span className="mb-1.5 block text-[9px] font-semibold uppercase tracking-[0.18em] text-white/45">
        {label}
      </span>
      <div className="flex gap-2">
        <input
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder="https://… or upload"
          disabled={disabled}
          className="min-w-0 flex-1 border border-white/15 bg-[#080808] px-3.5 py-3 font-sans text-sm text-white placeholder:text-white/25 focus:border-white focus:outline-none disabled:opacity-50"
        />
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={disabled || uploading}
          className="inline-flex flex-none items-center justify-center gap-2 border border-white/20 px-3.5 py-3 text-[9px] font-bold uppercase tracking-[0.14em] text-white/65 transition-colors hover:border-white hover:text-white disabled:opacity-40"
        >
          {uploading ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Upload className="h-3.5 w-3.5" />
          )}
          Upload
        </button>
        <input
          ref={inputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/gif"
          className="hidden"
          onChange={(event) => void handleFile(event.target.files?.[0])}
        />
      </div>
      {help && <p className="mt-1.5 text-[10px] leading-relaxed text-white/30">{help}</p>}
      {error && <p className="mt-1.5 text-[10px] leading-relaxed text-white/70">{error}</p>}
      {value ? (
        <div className="mt-3 flex items-center gap-3 border border-white/10 bg-[#080808] p-2.5">
          <SmartImage src={value} alt="" className="h-14 w-20 flex-none object-cover" />
          <span className="min-w-0 flex-1 truncate font-mono text-[9px] text-white/30">{value}</span>
          <button
            type="button"
            onClick={() => onChange('')}
            disabled={disabled}
            className="flex h-8 w-8 flex-none items-center justify-center border border-white/15 text-white/45 transition-colors hover:border-white/50 hover:text-white disabled:opacity-40"
            aria-label={`Remove ${label}`}
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      ) : (
        <div className="mt-3 flex items-center gap-3 border border-dashed border-white/10 px-3 py-4 text-[10px] uppercase tracking-[0.14em] text-white/25">
          <ImagePlus className="h-4 w-4" />
          No image selected
        </div>
      )}
    </div>
  );
}
