import { ChangeEvent, DragEvent, useRef, useState } from 'react';
import { FolderOpen, ImagePlus, Lock, Sparkles, UploadCloud } from 'lucide-react';

interface LandingScreenProps {
  onFilesSelected: (files: File[]) => void;
  restoring: boolean;
}

export function LandingScreen({ onFilesSelected, restoring }: LandingScreenProps) {
  const photoInputRef = useRef<HTMLInputElement>(null);
  const folderInputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);

  function handleInputChange(event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.currentTarget.files ?? []);
    if (files.length > 0) {
      onFilesSelected(files);
    }
    event.currentTarget.value = '';
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setIsDragging(false);
    const files = Array.from(event.dataTransfer.files);
    if (files.length > 0) {
      onFilesSelected(files);
    }
  }

  return (
    <main className="min-h-screen overflow-hidden bg-surface-app text-white">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_-20%,rgba(168,85,247,0.15),transparent_42%),radial-gradient(circle_at_20%_20%,rgba(99,102,241,0.08),transparent_35%),linear-gradient(180deg,rgba(255,255,255,0.04),transparent_22%)]" />
      <div className="relative mx-auto flex min-h-screen w-full max-w-6xl flex-col justify-center px-5 py-10 sm:px-8">
        <div className="mb-8 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <img src="/logo.png" alt="AirAlbum Logo" className="size-10 object-contain rounded-full border border-white/10 bg-white/[0.04] p-1.5" />
            <div>
              <p className="text-sm font-semibold tracking-[0.24em] text-white/[0.85]">AIRALBUM</p>
              <p className="text-xs text-white/[0.48]">Your memories, floating around you.</p>
            </div>
          </div>
          <div className="hidden items-center gap-2 text-sm text-white/[0.52] sm:flex">
            <Lock className="size-4 text-accent" />
            Local-only storage
          </div>
        </div>

        <section
          className={[
            'group relative flex min-h-[560px] flex-col justify-between overflow-hidden rounded-[32px] border p-6 shadow-panel transition sm:p-10',
            isDragging
              ? 'border-accent/80 bg-accent/[0.07] shadow-glow'
              : 'border-white/10 bg-white/[0.035]',
          ].join(' ')}
          onDragOver={(event) => {
            event.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
        >
          <div className="pointer-events-none absolute inset-x-10 top-0 h-px bg-gradient-to-r from-transparent via-white/30 to-transparent" />
          <div className="grid gap-8 lg:grid-cols-[1.04fr_0.96fr] lg:items-center">
            <div className="max-w-3xl">
              <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-white/10 bg-black/30 px-3 py-1.5 text-xs text-white/[0.62]">
                <UploadCloud className="size-3.5 text-accent" />
                JPG, PNG, WEBP
              </div>
              <h1 className="max-w-4xl text-balance text-5xl font-semibold leading-[0.96] tracking-normal text-white sm:text-7xl lg:text-8xl">
                Drop your photos into space
              </h1>
              <p className="mt-6 max-w-2xl text-xl leading-8 text-white/[0.58] sm:text-2xl">
                Your photos never leave your device
              </p>
            </div>

            <div className="relative min-h-[260px] overflow-hidden rounded-3xl border border-white/10 bg-black/[0.28]">
              <div className="absolute left-[12%] top-[15%] h-28 w-40 rotate-[-9deg] rounded-xl border border-white/[0.18] bg-white shadow-[0_30px_90px_rgba(0,0,0,0.45)]" />
              <div className="absolute right-[10%] top-[24%] h-32 w-24 rotate-[13deg] rounded-xl border border-white/[0.18] bg-white shadow-[0_30px_90px_rgba(0,0,0,0.45)]" />
              <div className="absolute bottom-[14%] left-[30%] h-36 w-52 rotate-[4deg] rounded-xl border border-accent/40 bg-white shadow-glow" />
              <div className="absolute inset-0 bg-[radial-gradient(circle_at_52%_48%,transparent_18%,rgba(0,0,0,0.18)_70%)]" />
            </div>
          </div>

          <div className="mt-10 flex flex-col gap-3 sm:flex-row">
            <button
              className="inline-flex h-14 items-center justify-center gap-3 rounded-full bg-white px-6 text-sm font-semibold text-black transition hover:bg-accent focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent disabled:cursor-wait disabled:opacity-60"
              type="button"
              disabled={restoring}
              onClick={() => folderInputRef.current?.click()}
            >
              <FolderOpen className="size-5" />
              Upload Folder
            </button>
            <button
              className="inline-flex h-14 items-center justify-center gap-3 rounded-full border border-white/[0.15] bg-white/[0.06] px-6 text-sm font-semibold text-white transition hover:border-accent/60 hover:text-accent focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent disabled:cursor-wait disabled:opacity-60"
              type="button"
              disabled={restoring}
              onClick={() => photoInputRef.current?.click()}
            >
              <ImagePlus className="size-5" />
              Upload Photos
            </button>
          </div>

          {restoring ? <p className="mt-5 text-sm text-white/[0.48]">Restoring your last space...</p> : null}
        </section>
      </div>

      <input
        ref={photoInputRef}
        className="hidden"
        type="file"
        accept="image/jpeg,image/png,image/webp"
        multiple
        onChange={handleInputChange}
      />
      <input
        ref={folderInputRef}
        className="hidden"
        type="file"
        accept="image/jpeg,image/png,image/webp"
        multiple
        webkitdirectory=""
        directory=""
        onChange={handleInputChange}
      />
    </main>
  );
}
