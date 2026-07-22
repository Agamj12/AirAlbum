import { useEffect, useMemo, useRef, useState } from 'react';
import type { MutableRefObject } from 'react';
import { Hand } from 'lucide-react';
import type { NormalizedLandmark } from '@mediapipe/tasks-vision';
import { PhotoSpaceScene } from '../../../three/scene/PhotoSpaceScene';
import { useWorkspaceStore } from '../../../store/workspaceStore';
import { useKeyboardShortcuts } from '../../../hooks/useKeyboardShortcuts';
import { saveWorkspaceExport } from '../../persistence/indexedDb';
import { createWorkspaceExport } from '../../persistence/layoutSerializer';
import type {
  HandTrackingService as HandTrackingServiceInstance,
  HandTrackingStatus,
} from '../../gestures/HandTrackingService';
import { Sidebar } from './Sidebar';
import { TopToolbar } from './TopToolbar';

export function WorkspaceScreen() {
  const containerRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sceneRef = useRef<PhotoSpaceScene | undefined>(undefined);
  const handServiceRef = useRef<HandTrackingServiceInstance | undefined>(undefined);
  const [cameraAvailable, setCameraAvailable] = useState(true);
  const [previewCardId, setPreviewCardId] = useState<string | undefined>(undefined);
  const [showGestureGuide, setShowGestureGuide] = useState(true);
  const previewRef = useRef<string | undefined>(undefined);
  useEffect(() => {
    previewRef.current = previewCardId;
  }, [previewCardId]);

  const pointingHoverIdRef = useRef<string | undefined>(undefined);
  const pointingHoverStartRef = useRef<number>(0);
  const lastPointTimeRef = useRef<number>(0);

  const [handStatus, setHandStatus] = useState<HandTrackingStatus>({
    state: 'idle',
    message: 'Hand tracking off',
  });

  const drawHand = (landmarksList: NormalizedLandmark[][]) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (landmarksList.length === 0) return;

    if (canvas.width !== canvas.clientWidth || canvas.height !== canvas.clientHeight) {
      canvas.width = canvas.clientWidth;
      canvas.height = canvas.clientHeight;
    }

    const FINGER_PATHS = [
      [0, 1, 2, 3, 4],       // Thumb
      [0, 5, 6, 7, 8],       // Index
      [9, 10, 11, 12],       // Middle
      [13, 14, 15, 16],      // Ring
      [0, 17, 18, 19, 20],   // Pinky
    ];
    const PALM_CONNECTIONS = [
      [5, 9], [9, 13], [13, 17]
    ];

    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    for (const landmarks of landmarksList) {
      // Subtle theme purple lines (low opacity, low visibility)
      ctx.strokeStyle = 'rgba(168, 85, 247, 0.35)';
      for (const path of FINGER_PATHS) {
        ctx.beginPath();
        for (let i = 0; i < path.length; i++) {
          const idx = path[i];
          const pt = landmarks[idx];
          if (!pt) continue;
          const x = pt.x * canvas.width;
          const y = pt.y * canvas.height;
          if (i === 0) {
            ctx.moveTo(x, y);
          } else {
            ctx.lineTo(x, y);
          }
        }
        ctx.stroke();
      }

      for (const conn of PALM_CONNECTIONS) {
        const pt1 = landmarks[conn[0]];
        const pt2 = landmarks[conn[1]];
        if (pt1 && pt2) {
          ctx.beginPath();
          ctx.moveTo(pt1.x * canvas.width, pt1.y * canvas.height);
          ctx.lineTo(pt2.x * canvas.width, pt2.y * canvas.height);
          ctx.stroke();
        }
      }

      // Soft red dots for joints (low opacity)
      ctx.fillStyle = 'rgba(239, 68, 68, 0.45)';
      for (const pt of landmarks) {
        if (!pt) continue;
        ctx.beginPath();
        ctx.arc(pt.x * canvas.width, pt.y * canvas.height, 4, 0, 2 * Math.PI);
        ctx.fill();
      }
    }
  };

  const cards = useWorkspaceStore((state) => state.cards);
  const selectedCardId = useWorkspaceStore((state) => state.selectedCardId);
  const hoveredCardId = useWorkspaceStore((state) => state.hoveredCardId);
  const handTrackingEnabled = useWorkspaceStore((state) => state.handTrackingEnabled);
  const selectCard = useWorkspaceStore((state) => state.selectCard);
  const hoverCard = useWorkspaceStore((state) => state.hoverCard);
  const updateCardTransform = useWorkspaceStore((state) => state.updateCardTransform);
  const setStats = useWorkspaceStore((state) => state.setStats);
  const setHandTrackingEnabled = useWorkspaceStore((state) => state.setHandTrackingEnabled);

  useKeyboardShortcuts(sceneRef as MutableRefObject<PhotoSpaceScene | undefined>);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) {
      return undefined;
    }

    const scene = new PhotoSpaceScene(container, {
      onSelect: (id) => useWorkspaceStore.getState().selectCard(id),
      onHover: (id) => useWorkspaceStore.getState().hoverCard(id),
      onTransform: ({ id, position, rotation, scale }) =>
        useWorkspaceStore.getState().updateCardTransform(id, { position, rotation, scale }),
      onStats: (stats) => useWorkspaceStore.getState().setStats(stats),
      onDelete: (id) => useWorkspaceStore.getState().removeCard(id),
    });

    sceneRef.current = scene;
    scene.setCards(useWorkspaceStore.getState().cards);
    scene.setSelection(useWorkspaceStore.getState().selectedCardId, useWorkspaceStore.getState().hoveredCardId);
    scene.start();

    return () => {
      scene.dispose();
      sceneRef.current = undefined;
    };
  }, []);

  useEffect(() => {
    sceneRef.current?.setCards(cards);
  }, [cards]);

  useEffect(() => {
    sceneRef.current?.setSelection(selectedCardId, hoveredCardId);
  }, [selectedCardId, hoveredCardId]);

  useEffect(() => {
    let stream: MediaStream | undefined;

    async function startCamera() {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: {
            facingMode: 'user',
            width: { ideal: 1920 },
            height: { ideal: 1080 },
          },
        });
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }
        setCameraAvailable(true);
      } catch {
        setCameraAvailable(false);
      }
    }

    void startCamera();

    return () => {
      stream?.getTracks().forEach((track) => track.stop());
    };
  }, []);

  useEffect(() => {
    if (!handTrackingEnabled || !videoRef.current) {
      handServiceRef.current?.dispose();
      handServiceRef.current = undefined;
      if (!handTrackingEnabled) {
        setHandStatus({ state: 'idle', message: 'Hand tracking off' });
      }
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        ctx?.clearRect(0, 0, canvas.width, canvas.height);
      }
      return undefined;
    }

    const scene = sceneRef.current;
    const video = videoRef.current;
    if (!scene) {
      return undefined;
    }
    const activeScene = scene;

    let disposed = false;

    async function startHandTracking() {
      const { HandTrackingService } = await import('../../gestures/HandTrackingService');
      if (disposed) {
        return;
      }

      const service = new HandTrackingService(
        video,
        {
          onGrabStart: () => {
            if (!useWorkspaceStore.getState().selectedCardId) {
              useWorkspaceStore.getState().selectCard(useWorkspaceStore.getState().cards[0]?.id);
            }
          },
          onGrabMove: (normalized) => activeScene.moveSelectedToNormalized(normalized),
          onGrabEnd: () => undefined,
          onDepth: (delta) => activeScene.adjustSelectedDepth(delta),
          onRotate: (deltaRadians) => activeScene.rotateSelected(deltaRadians),
          onScale: (delta) => activeScene.scaleSelected(delta),
          onSpin: (velocity) => {
            if (previewRef.current) {
              setPreviewCardId(undefined);
            } else {
              activeScene.addSceneSpin(velocity);
            }
          },
          onStopMotion: () => {
            if (previewRef.current) {
              setPreviewCardId(undefined);
            } else {
              activeScene.stopMotion();
            }
          },
          onToggleStar: () => {
            const selectedId = useWorkspaceStore.getState().selectedCardId;
            if (selectedId) {
              useWorkspaceStore.getState().toggleStarCard(selectedId);
            }
          },
          onPreview: () => {
            const hoveredId = useWorkspaceStore.getState().hoveredCardId;
            if (hoveredId) {
              setPreviewCardId(hoveredId);
            } else {
              const selectedId = useWorkspaceStore.getState().selectedCardId;
              if (selectedId) {
                setPreviewCardId(selectedId);
              }
            }
          },
          onDelete: () => {
            const selectedId = useWorkspaceStore.getState().selectedCardId;
            if (selectedId) {
              activeScene.animateDelete(selectedId);
            }
          },
          onPoint: ({ x, y }) => {
            const cardId = activeScene.hitTestNormalized(x, y);

            if (cardId !== undefined) {
              useWorkspaceStore.getState().hoverCard(cardId);
              if (pointingHoverIdRef.current !== cardId) {
                pointingHoverIdRef.current = cardId;
                pointingHoverStartRef.current = performance.now();
              } else if (pointingHoverStartRef.current !== Infinity) {
                const elapsed = performance.now() - pointingHoverStartRef.current;
                if (elapsed > 800) {
                  useWorkspaceStore.getState().selectCard(cardId);
                  pointingHoverStartRef.current = Infinity;
                }
              }
              lastPointTimeRef.current = performance.now();
            } else {
              if (performance.now() - lastPointTimeRef.current > 200) {
                useWorkspaceStore.getState().hoverCard(undefined);
                pointingHoverIdRef.current = undefined;
                pointingHoverStartRef.current = 0;
              }
            }
          },
          onPointEnd: () => {
            setTimeout(() => {
              if (performance.now() - lastPointTimeRef.current > 200) {
                useWorkspaceStore.getState().hoverCard(undefined);
                pointingHoverIdRef.current = undefined;
                pointingHoverStartRef.current = 0;
              }
            }, 200);
          },
        },
        setHandStatus,
        (landmarks) => {
          drawHand(landmarks);
        }
      );

      handServiceRef.current = service;
      await service.start();
    }

    void startHandTracking();

    return () => {
      disposed = true;
      handServiceRef.current?.dispose();
      handServiceRef.current = undefined;
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        ctx?.clearRect(0, 0, canvas.width, canvas.height);
      }
    };
  }, [handTrackingEnabled]);

  const selectedCard = useMemo(
    () => cards.find((card) => card.id === selectedCardId),
    [cards, selectedCardId],
  );

  async function handleSave() {
    await saveWorkspaceExport(createWorkspaceExport(cards, sceneRef.current?.getCameraSnapshot()));
    setStats({ selectedName: selectedCard?.name });
  }

  return (
    <main className="relative h-screen overflow-hidden bg-surface-app text-white">
      <video
        ref={videoRef}
        aria-hidden="true"
        className="absolute inset-0 h-full w-full scale-x-[-1] object-cover opacity-[0.72] saturate-[0.82]"
        muted
        playsInline
      />
      <canvas
        ref={canvasRef}
        className="pointer-events-none absolute inset-0 h-full w-full scale-x-[-1] object-cover z-10"
      />
      <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(5,5,5,0.42),rgba(5,5,5,0.22)_42%,rgba(5,5,5,0.64)),radial-gradient(circle_at_50%_20%,transparent,rgba(5,5,5,0.54)_70%)]" />
      {!cameraAvailable ? (
        <div className="absolute inset-0 grid place-items-center bg-surface-app">
          <p className="rounded-full border border-white/10 bg-white/[0.045] px-5 py-3 text-sm text-white/[0.58]">
            Camera unavailable
          </p>
        </div>
      ) : null}
      <div ref={containerRef} className="absolute inset-0" />
      <TopToolbar
        handTrackingEnabled={handTrackingEnabled}
        handStatus={handStatus}
        onFocus={() => {
          if (selectedCardId) {
            sceneRef.current?.focusCard(selectedCardId);
          }
        }}
        onHandTrackingToggle={setHandTrackingEnabled}
        onSave={handleSave}
        onSpin={() => sceneRef.current?.addSceneSpin({ x: 1.5, y: 0.18 })}
        onZoomIn={() => sceneRef.current?.zoomScene(-1)}
        onZoomOut={() => sceneRef.current?.zoomScene(1)}
      />
      <Sidebar sceneRef={sceneRef as MutableRefObject<PhotoSpaceScene | undefined>} />
    
    {/* Collapsible Left-Side Gesture Guide Column */}
    {showGestureGuide ? (
      <div className="absolute left-4 top-24 z-30 flex max-h-[calc(100vh-7rem)] w-72 flex-col rounded-[28px] border border-white/10 bg-black/[0.48] text-white shadow-panel backdrop-blur-2xl transition-all duration-300">
        <div className="flex items-center justify-between border-b border-white/10 p-4 animate-fadeIn">
          <div className="flex items-center gap-2">
            <Hand className="size-4 text-accent" />
            <h2 className="text-sm font-semibold">Gesture Guide</h2>
          </div>
          <button
            onClick={() => setShowGestureGuide(false)}
            className="grid size-7 place-items-center rounded-full border border-white/10 text-white/[0.64] transition hover:border-accent/60 hover:text-accent focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            aria-label="Collapse Gesture Guide"
          >
            ✕
          </button>
        </div>
        <div className="overflow-y-auto p-4 flex flex-col gap-3.5 text-xs leading-relaxed text-white/[0.7] scrollbar-thin">
          <div className="flex items-start gap-2.5">
            <span className="text-base select-none">🤏</span>
            <div>
              <p className="font-semibold text-white/90">Grab & Drag</p>
              <p className="text-[11px] text-white/50">Pinch index + thumb to select and drag a photo.</p>
            </div>
          </div>
          <div className="flex items-start gap-2.5">
            <span className="text-base select-none">👆</span>
            <div>
              <p className="font-semibold text-white/90">Point & Hover</p>
              <p className="text-[11px] text-white/50">Point index finger to hover a photo. Hold it for 0.8s to select or switch selection.</p>
            </div>
          </div>
          <div className="flex items-start gap-2.5">
            <span className="text-base select-none">🔄</span>
            <div>
              <p className="font-semibold text-white/90">Rotate Photo</p>
              <p className="text-[11px] text-white/50">While grabbing, twist your wrist to rotate the photo.</p>
            </div>
          </div>
          <div className="flex items-start gap-2.5">
            <span className="text-base select-none">👐</span>
            <div>
              <p className="font-semibold text-white/90">Scale Photo</p>
              <p className="text-[11px] text-white/50">Spread two hands apart or close together to resize.</p>
            </div>
          </div>
          <div className="flex items-start gap-2.5">
            <span className="text-base select-none">👋</span>
            <div>
              <p className="font-semibold text-white/90">Spin Space</p>
              <p className="text-[11px] text-white/50">Flick one open hand quickly to spin the photo cloud.</p>
            </div>
          </div>
          <div className="flex items-start gap-2.5">
            <span className="text-base select-none">✊</span>
            <div>
              <p className="font-semibold text-white/90">Stop Motion</p>
              <p className="text-[11px] text-white/50">Make a solid fist to immediately stop camera spin.</p>
            </div>
          </div>
          <div className="flex items-start gap-2.5">
            <span className="text-base select-none">✌️</span>
            <div>
              <p className="font-semibold text-white/90">Preview Lightbox</p>
              <p className="text-[11px] text-white/50">Hold peace sign for 0.8s on a photo to view fullscreen.</p>
            </div>
          </div>
          <div className="flex items-start gap-2.5">
            <span className="text-base select-none">👍</span>
            <div>
              <p className="font-semibold text-white/90">Star Favorite</p>
              <p className="text-[11px] text-white/50">Hold thumbs up for 0.8s on selected photo to toggle star.</p>
            </div>
          </div>
          <div className="flex items-start gap-2.5">
            <span className="text-base select-none">👎</span>
            <div>
              <p className="font-semibold text-white/90">Delete / Bin</p>
              <p className="text-[11px] text-white/50">Hold thumbs down for 0.8s or drag photo to the 3D Bin.</p>
            </div>
          </div>
        </div>
      </div>
    ) : (
      <button
        onClick={() => setShowGestureGuide(true)}
        className="absolute left-4 top-24 z-30 grid size-11 place-items-center rounded-full border border-white/10 bg-black/[0.48] text-white/[0.78] backdrop-blur-xl transition hover:border-accent/60 hover:text-accent focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        title="Show Gesture Guide"
        aria-label="Open Gesture Guide"
      >
        <Hand className="size-5" />
      </button>
    )}

    <div className="pointer-events-none absolute bottom-4 left-4 z-20 rounded-full border border-white/10 bg-black/[0.42] px-4 py-2 font-mono text-xs text-white/40 backdrop-blur-xl">
      {cards.length} photos
    </div>

      {previewCardId ? (() => {
        const card = cards.find((c) => c.id === previewCardId);
        if (!card) return null;
        return (
          <div
            className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-black/85 p-6 backdrop-blur-xl transition-all duration-300"
            onClick={() => setPreviewCardId(undefined)}
          >
            <div className="relative max-w-4xl max-h-[80vh] flex flex-col items-center gap-4" onClick={(e) => e.stopPropagation()}>
              <img
                src={card.imageUrl}
                alt={card.name}
                className="max-w-full max-h-[70vh] object-contain rounded-2xl border border-white/10 shadow-2xl"
              />
              <div className="text-center">
                <h2 className="text-xl font-semibold text-white flex items-center justify-center gap-2">
                  {card.name}
                  {card.starred ? <span className="text-amber-500 text-lg">★</span> : null}
                </h2>
                <p className="text-sm text-white/50 mt-1">Uploaded {new Date(card.createdAt).toLocaleDateString()}</p>
                <p className="text-xs text-white/40 mt-3 font-mono">Click anywhere or make fist / show open hand to close</p>
              </div>
            </div>
            <button
              className="absolute top-6 right-6 grid size-12 place-items-center rounded-full border border-white/10 bg-black/40 text-white/80 hover:bg-white/10 hover:text-white transition"
              onClick={() => setPreviewCardId(undefined)}
            >
              ✕
            </button>
          </div>
        );
      })() : null}
    </main>
  );
}
