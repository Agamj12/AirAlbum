import { Hand, Loader2, TriangleAlert } from 'lucide-react';
import type { HandTrackingStatus } from '../HandTrackingService';

interface HandTrackingToggleProps {
  enabled: boolean;
  status: HandTrackingStatus;
  onToggle: (enabled: boolean) => void;
}

export function HandTrackingToggle({ enabled, status, onToggle }: HandTrackingToggleProps) {
  const isLoading = status.state === 'loading';
  const isError = status.state === 'error';

  return (
    <div className="flex items-center gap-2 rounded-full border border-white/10 bg-black/[0.42] p-1.5 backdrop-blur-xl">
      <button
        className={[
          'inline-flex h-10 items-center gap-2 rounded-full px-4 text-sm font-medium transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent',
          enabled
            ? 'bg-accent text-black'
            : 'bg-white/[0.06] text-white/[0.68] hover:bg-white/[0.1] hover:text-white',
        ].join(' ')}
        type="button"
        onClick={() => onToggle(!enabled)}
      >
        {isLoading ? <Loader2 className="size-4 animate-spin" /> : <Hand className="size-4" />}
        Gestures
      </button>
      <div className="hidden min-w-0 items-center gap-1.5 pr-3 text-xs text-white/[0.48] md:flex">
        {isError ? <TriangleAlert className="size-3.5 text-accent" /> : null}
        <span className="max-w-52 truncate">{status.message}</span>
      </div>
    </div>
  );
}
