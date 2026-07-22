import { Suspense, lazy, useEffect, useState } from 'react';
import { LandingScreen } from './features/upload/components/LandingScreen';
import { ProcessingScreen } from './features/upload/components/ProcessingScreen';
import { processPhotoFiles } from './features/upload/uploadPipeline';
import {
  getAllPhotoRecords,
  getStoredSidebarPreference,
  loadWorkspaceExport,
  replacePhotoRecords,
  saveWorkspaceExport,
} from './features/persistence/indexedDb';
import {
  createCardsFromRecords,
  createWorkspaceExport,
} from './features/persistence/layoutSerializer';
import { useWorkspaceStore } from './store/workspaceStore';

const WorkspaceScreen = lazy(() =>
  import('./features/workspace/components/WorkspaceScreen').then((module) => ({
    default: module.WorkspaceScreen,
  })),
);

export function App() {
  const [restoring, setRestoring] = useState(true);
  const phase = useWorkspaceStore((state) => state.phase);
  const processing = useWorkspaceStore((state) => state.processing);
  const setPhase = useWorkspaceStore((state) => state.setPhase);
  const setCards = useWorkspaceStore((state) => state.setCards);
  const setProcessing = useWorkspaceStore((state) => state.setProcessing);
  const resetProcessing = useWorkspaceStore((state) => state.resetProcessing);
  const setSidebarCollapsed = useWorkspaceStore((state) => state.setSidebarCollapsed);

  useEffect(() => {
    let isMounted = true;

    async function restoreWorkspace() {
      try {
        const [records, layout] = await Promise.all([getAllPhotoRecords(), loadWorkspaceExport()]);
        if (!isMounted) {
          return;
        }

        setSidebarCollapsed(getStoredSidebarPreference());

        if (records.length > 0) {
          const cards = createCardsFromRecords(records, layout);
          setCards(cards);
          setPhase('workspace');
        }
      } finally {
        if (isMounted) {
          setRestoring(false);
        }
      }
    }

    void restoreWorkspace();

    return () => {
      isMounted = false;
    };
  }, [setCards, setPhase, setSidebarCollapsed]);

  async function handleFilesSelected(files: File[]) {
    setPhase('processing');
    resetProcessing();

    try {
      const { cards, records } = await processPhotoFiles(files, (progress) => {
        setProcessing(progress);
      });

      await replacePhotoRecords(records);
      setCards(cards);
      await saveWorkspaceExport(createWorkspaceExport(cards));
      setPhase('workspace');
    } catch (error) {
      resetProcessing();
      setPhase('landing');
      window.alert(error instanceof Error ? error.message : 'Could not process photos.');
    }
  }

  if (phase === 'processing') {
    return <ProcessingScreen processing={processing} />;
  }

  if (phase === 'workspace') {
    return (
      <Suspense fallback={<div className="grid min-h-screen place-items-center bg-surface-app text-white">Opening space</div>}>
        <WorkspaceScreen />
      </Suspense>
    );
  }

  return <LandingScreen restoring={restoring} onFilesSelected={handleFilesSelected} />;
}
