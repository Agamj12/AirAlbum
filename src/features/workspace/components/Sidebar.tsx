import { ChangeEvent, useRef, useState } from 'react';
import type { MutableRefObject, ReactNode } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  FileJson,
  Image,
  Import,
  RotateCcw,
  Save,
  Trash2,
} from 'lucide-react';
import type { PhotoSpaceScene } from '../../../three/scene/PhotoSpaceScene';
import type { WorkspaceExport } from '../../../types/photo';
import { useWorkspaceStore } from '../../../store/workspaceStore';
import {
  applyImportedLayout,
  createWorkspaceExport,
} from '../../persistence/layoutSerializer';
import {
  clearWorkspaceData,
  saveWorkspaceExport,
  setStoredSidebarPreference,
} from '../../persistence/indexedDb';

interface SidebarProps {
  sceneRef: MutableRefObject<PhotoSpaceScene | undefined>;
}

export function Sidebar({ sceneRef }: SidebarProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [status, setStatus] = useState('');
  const cards = useWorkspaceStore((state) => state.cards);
  const selectedCardId = useWorkspaceStore((state) => state.selectedCardId);
  const stats = useWorkspaceStore((state) => state.stats);
  const collapsed = useWorkspaceStore((state) => state.sidebarCollapsed);
  const setSidebarCollapsed = useWorkspaceStore((state) => state.setSidebarCollapsed);
  const setCards = useWorkspaceStore((state) => state.setCards);
  const resetLayout = useWorkspaceStore((state) => state.resetLayout);
  const selectedCard = cards.find((card) => card.id === selectedCardId);

  async function handleSave() {
    const workspace = createWorkspaceExport(cards, sceneRef.current?.getCameraSnapshot());
    await saveWorkspaceExport(workspace);
    setStatus('Saved');
  }

  function handleExport() {
    const workspace = createWorkspaceExport(cards, sceneRef.current?.getCameraSnapshot());
    const blob = new Blob([JSON.stringify(workspace, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `airalbum-${new Date().toISOString().slice(0, 10)}.json`;
    anchor.click();
    URL.revokeObjectURL(url);
    setStatus('Exported JSON');
  }

  async function handleImport(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = '';
    if (!file) {
      return;
    }

    try {
      const workspace = JSON.parse(await file.text()) as WorkspaceExport;
      if (
        (workspace.product !== 'PhotoSpace AR' && workspace.product !== 'AirAlbum') ||
        !Array.isArray(workspace.cards)
      ) {
        throw new Error('Invalid workspace file');
      }
      const importedCards = applyImportedLayout(cards, workspace);
      if (importedCards.length === 0) {
        throw new Error('No matching local photos found');
      }
      setCards(importedCards);
      await saveWorkspaceExport(createWorkspaceExport(importedCards, workspace.camera));
      setStatus(`Imported ${importedCards.length}`);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : 'Import failed');
    }
  }

  async function handleClear() {
    await clearWorkspaceData();
    useWorkspaceStore.setState({ cards: [], selectedCardId: undefined, phase: 'landing' });
  }

  function handleCollapsedChange(nextValue: boolean) {
    setSidebarCollapsed(nextValue);
    setStoredSidebarPreference(nextValue);
  }

  if (collapsed) {
    return (
      <button
        aria-label="Open sidebar"
        className="absolute right-4 top-24 z-30 grid size-11 place-items-center rounded-full border border-white/10 bg-black/[0.48] text-white/[0.78] backdrop-blur-xl transition hover:border-accent/60 hover:text-accent focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        type="button"
        onClick={() => handleCollapsedChange(false)}
      >
        <ChevronLeft className="size-5" />
      </button>
    );
  }

  return (
    <aside className="absolute right-4 top-24 z-30 flex max-h-[calc(100vh-7rem)] w-[min(360px,calc(100vw-2rem))] flex-col overflow-hidden rounded-[28px] border border-white/10 bg-black/[0.48] text-white shadow-panel backdrop-blur-2xl">
      <div className="flex items-center justify-between border-b border-white/10 p-4">
        <div className="flex items-center gap-2.5">
          <img src="/logo.png" alt="AirAlbum" className="size-8 object-contain rounded-full border border-white/10 bg-white/[0.04] p-0.5" />
          <div>
            <p className="font-mono text-[9px] uppercase tracking-[0.28em] text-white/[0.42]">Workspace</p>
            <h2 className="text-base font-semibold leading-tight">AirAlbum</h2>
          </div>
        </div>
        <button
          aria-label="Collapse sidebar"
          className="grid size-9 place-items-center rounded-full border border-white/10 text-white/[0.64] transition hover:border-accent/60 hover:text-accent focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          type="button"
          onClick={() => handleCollapsedChange(true)}
        >
          <ChevronRight className="size-4" />
        </button>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto p-4">
        <div className="grid grid-cols-3 gap-2">
          <Metric label="Photos" value={stats.cardCount} />
          <Metric label="Textures" value={stats.textureCount} />
          <Metric label="MB" value={stats.memoryEstimateMb} />
        </div>

        <section className="mt-5 rounded-2xl border border-white/10 bg-white/[0.035] p-4">
          <div className="mb-3 flex items-center gap-2 text-sm font-medium text-white/[0.74]">
            <Image className="size-4 text-accent" />
            Selected
          </div>
          {selectedCard ? (
            <div className="space-y-2">
              <p className="truncate text-base font-medium">{selectedCard.name}</p>
              <div className="grid grid-cols-2 gap-2 font-mono text-xs text-white/[0.48]">
                <span>X {selectedCard.position.x.toFixed(2)}</span>
                <span>Y {selectedCard.position.y.toFixed(2)}</span>
                <span>Z {selectedCard.position.z.toFixed(2)}</span>
                <span>S {selectedCard.scale.toFixed(2)}</span>
              </div>
            </div>
          ) : (
            <p className="text-sm text-white/[0.42]">No photo selected</p>
          )}
        </section>

        <div className="mt-5 grid gap-2">
          <ActionButton icon={<Save className="size-4" />} label="Save layout" onClick={handleSave} />
          <ActionButton
            icon={<RotateCcw className="size-4" />}
            label="Reset layout"
            onClick={() => {
              resetLayout();
              setStatus('Reset');
            }}
          />
          <ActionButton icon={<Download className="size-4" />} label="Export workspace" onClick={handleExport} />
          <ActionButton
            icon={<Import className="size-4" />}
            label="Import workspace"
            onClick={() => fileInputRef.current?.click()}
          />
          <ActionButton icon={<Trash2 className="size-4" />} label="Clear workspace" tone="danger" onClick={handleClear} />
        </div>

        <div className="mt-5 rounded-2xl border border-white/10 bg-black/30 p-4">
          <div className="mb-2 flex items-center gap-2 text-sm font-medium text-white/[0.74]">
            <FileJson className="size-4 text-accent" />
            Export format
          </div>
          <pre className="overflow-hidden text-ellipsis whitespace-pre-wrap font-mono text-[11px] leading-5 text-white/[0.44]">
{`{
  "cards": [],
  "camera": {},
  "createdAt": ""
}`}
          </pre>
        </div>
      </div>

      <div className="border-t border-white/10 px-4 py-3 text-xs text-white/[0.42]">
        {status || 'Local layout storage active'}
      </div>

      <input ref={fileInputRef} className="hidden" type="file" accept="application/json" onChange={handleImport} />
    </aside>
  );
}

function Metric({ label, value }: { label: string; value: number | string }) {
  return (
    <div className="rounded-2xl border border-white/10 bg-white/[0.035] p-3">
      <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-white/[0.38]">{label}</p>
      <p className="mt-2 text-xl font-semibold">{value}</p>
    </div>
  );
}

function ActionButton({
  icon,
  label,
  onClick,
  tone = 'default',
}: {
  icon: ReactNode;
  label: string;
  onClick: () => void;
  tone?: 'default' | 'danger';
}) {
  return (
    <button
      className={[
        'flex h-11 items-center justify-between rounded-full border px-4 text-sm font-medium transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent',
        tone === 'danger'
          ? 'border-white/10 bg-white/[0.035] text-white/[0.56] hover:border-red-400/50 hover:text-red-200'
          : 'border-white/10 bg-white/[0.055] text-white/[0.76] hover:border-accent/55 hover:text-accent',
      ].join(' ')}
      type="button"
      onClick={onClick}
    >
      <span>{label}</span>
      {icon}
    </button>
  );
}
