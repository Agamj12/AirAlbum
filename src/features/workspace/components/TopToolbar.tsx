import type { ReactNode } from 'react';
import { Maximize2, Minus, Plus, Rotate3D, Save } from 'lucide-react';
import type { HandTrackingStatus } from '../../gestures/HandTrackingService';
import { HandTrackingToggle } from '../../gestures/components/HandTrackingToggle';

interface TopToolbarProps {
  handTrackingEnabled: boolean;
  handStatus: HandTrackingStatus;
  onHandTrackingToggle: (enabled: boolean) => void;
  onSave: () => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onSpin: () => void;
  onFocus: () => void;
}

export function TopToolbar({
  handTrackingEnabled,
  handStatus,
  onHandTrackingToggle,
  onSave,
  onZoomIn,
  onZoomOut,
  onSpin,
  onFocus,
}: TopToolbarProps) {
  return (
    <div className="absolute left-4 right-4 top-4 z-30 flex flex-wrap items-center justify-between gap-3 text-white">
      <div className="flex items-center gap-2.5 rounded-full border border-white/10 bg-black/[0.42] px-3.5 py-2 backdrop-blur-xl">
        <img src="/logo.png" alt="AirAlbum Logo" className="size-6 object-contain rounded-full border border-white/10 bg-white/[0.04] p-0.5" />
        <span className="text-sm font-semibold">AirAlbum</span>
        <span className="hidden font-mono text-xs text-white/[0.38] sm:inline">LOCAL</span>
      </div>

      <div className="flex flex-wrap items-center justify-end gap-2">
        <IconButton label="Zoom out" onClick={onZoomOut}>
          <Minus className="size-4" />
        </IconButton>
        <IconButton label="Zoom in" onClick={onZoomIn}>
          <Plus className="size-4" />
        </IconButton>
        <IconButton label="Spin scene" onClick={onSpin}>
          <Rotate3D className="size-4" />
        </IconButton>
        <IconButton label="Focus selected" onClick={onFocus}>
          <Maximize2 className="size-4" />
        </IconButton>
        <IconButton label="Save layout" onClick={onSave}>
          <Save className="size-4" />
        </IconButton>
        <HandTrackingToggle enabled={handTrackingEnabled} status={handStatus} onToggle={onHandTrackingToggle} />
      </div>
    </div>
  );
}

function IconButton({
  children,
  label,
  onClick,
}: {
  children: ReactNode;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      aria-label={label}
      className="grid size-11 place-items-center rounded-full border border-white/10 bg-black/[0.42] text-white/[0.72] backdrop-blur-xl transition hover:border-accent/60 hover:text-accent focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
      title={label}
      type="button"
      onClick={onClick}
    >
      {children}
    </button>
  );
}
