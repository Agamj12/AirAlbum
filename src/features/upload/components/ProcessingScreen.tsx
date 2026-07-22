import { Check, Loader2 } from 'lucide-react';
import type { ProcessingState } from '../../../types/photo';

interface ProcessingScreenProps {
  processing: ProcessingState;
}

const STEP_LABELS: Array<{ key: ProcessingState['step']; label: string }> = [
  { key: 'reading', label: 'Reading files' },
  { key: 'decoding', label: 'Decoding images' },
  { key: 'textures', label: 'Generating textures' },
  { key: 'space', label: 'Building space' },
];

export function ProcessingScreen({ processing }: ProcessingScreenProps) {
  const progress =
    processing.total === 0 ? 0 : Math.round((processing.completed / processing.total) * 100);

  return (
    <main className="grid min-h-screen place-items-center bg-surface-app px-5 text-white">
      <section className="w-full max-w-4xl">
        <div className="mb-8 flex items-end justify-between gap-6">
          <div>
            <div className="mb-3 flex items-center gap-2">
              <img src="/logo.png" alt="AirAlbum" className="size-5 object-contain rounded-full" />
              <p className="font-mono text-xs uppercase tracking-[0.3em] text-accent/80">
                AirAlbum
              </p>
            </div>
            <h1 className="text-4xl font-semibold tracking-normal sm:text-6xl">Building your space</h1>
          </div>
          <div className="font-mono text-3xl text-white/[0.82]">{progress}%</div>
        </div>

        <div className="overflow-hidden rounded-full border border-white/10 bg-white/[0.06] p-1">
          <div
            className="h-2 rounded-full bg-accent transition-all duration-300"
            style={{ width: `${progress}%` }}
          />
        </div>

        <div className="mt-8 grid gap-3 sm:grid-cols-4">
          {STEP_LABELS.map((step) => {
            const isActive = processing.step === step.key;
            const isDone = STEP_LABELS.findIndex((item) => item.key === processing.step) > STEP_LABELS.findIndex((item) => item.key === step.key);

            return (
              <div
                className={[
                  'rounded-2xl border p-4 transition',
                  isActive
                    ? 'border-accent/60 bg-accent/[0.07] text-white'
                    : isDone
                      ? 'border-white/10 bg-white/[0.05] text-white/70'
                      : 'border-white/[0.08] bg-white/[0.025] text-white/[0.38]',
                ].join(' ')}
                key={step.key}
              >
                <div className="mb-3 flex size-8 items-center justify-center rounded-full border border-white/10">
                  {isDone ? (
                    <Check className="size-4 text-accent" />
                  ) : isActive ? (
                    <Loader2 className="size-4 animate-spin text-accent" />
                  ) : (
                    <span className="size-1.5 rounded-full bg-white/[0.28]" />
                  )}
                </div>
                <p className="text-sm font-medium">{step.label}</p>
              </div>
            );
          })}
        </div>

        <div className="mt-8 flex items-center justify-between gap-6">
          <p className="text-sm text-white/[0.52]">{processing.message}</p>
          <p className="font-mono text-xs text-white/[0.42]">
            {processing.completed} / {processing.total}
          </p>
        </div>

        <div className="mt-8 grid grid-cols-6 gap-3 sm:grid-cols-9">
          {processing.previews.map((preview) => (
            <div
              className="aspect-square overflow-hidden rounded-xl border border-white/10 bg-white/[0.04]"
              key={preview.id}
              title={preview.name}
            >
              <img
                alt=""
                className="h-full w-full object-cover"
                decoding="async"
                src={preview.thumbnailDataUrl}
              />
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}
