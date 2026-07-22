import { useEffect } from 'react';
import type { MutableRefObject } from 'react';
import { Vector3 } from 'three';
import type { PhotoSpaceScene } from '../three/scene/PhotoSpaceScene';
import { useWorkspaceStore } from '../store/workspaceStore';

export function useKeyboardShortcuts(sceneRef: MutableRefObject<PhotoSpaceScene | undefined>): void {
  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      const scene = sceneRef.current;
      const selectedId = useWorkspaceStore.getState().selectedCardId;

      if (!scene || !selectedId) {
        return;
      }

      const tagName = document.activeElement?.tagName.toLowerCase();
      if (tagName === 'input' || tagName === 'textarea' || tagName === 'select') {
        return;
      }

      const step = event.shiftKey ? 0.32 : 0.12;

      switch (event.key) {
        case 'ArrowLeft':
          event.preventDefault();
          scene.moveSelectedBy(new Vector3(-step, 0, 0));
          break;
        case 'ArrowRight':
          event.preventDefault();
          scene.moveSelectedBy(new Vector3(step, 0, 0));
          break;
        case 'ArrowUp':
          event.preventDefault();
          scene.moveSelectedBy(new Vector3(0, step, 0));
          break;
        case 'ArrowDown':
          event.preventDefault();
          scene.moveSelectedBy(new Vector3(0, -step, 0));
          break;
        case '+':
        case '=':
          event.preventDefault();
          scene.scaleSelected(0.08);
          break;
        case '-':
        case '_':
          event.preventDefault();
          scene.scaleSelected(-0.08);
          break;
        case 'r':
        case 'R':
          event.preventDefault();
          scene.resetSelectedRotation();
          break;
        case 'Delete':
        case 'Backspace':
          event.preventDefault();
          useWorkspaceStore.getState().removeCard(selectedId);
          break;
        default:
          break;
      }
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [sceneRef]);
}
