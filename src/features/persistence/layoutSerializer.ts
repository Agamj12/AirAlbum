import { Euler, Vector3 } from 'three';
import type {
  PhotoCard,
  StoredPhotoRecord,
  WorkspaceCameraSnapshot,
  WorkspaceExport,
} from '../../types/photo';
import {
  eulerToSerializable,
  generateCloudPosition,
  makeInitialRotation,
  serializableToEuler,
  serializableToVector3,
  serializeCard,
} from '../../utils/math';

export function createCardsFromRecords(
  records: StoredPhotoRecord[],
  layout?: WorkspaceExport,
): PhotoCard[] {
  const layoutCards = new Map(layout?.cards.map((card) => [card.id, card]));

  return records.map((record, index) => {
    const savedCard = layoutCards.get(record.id);

    return {
      id: record.id,
      name: record.name,
      imageUrl: URL.createObjectURL(record.blob),
      width: record.width,
      height: record.height,
      aspectRatio: record.aspectRatio,
      position: savedCard ? serializableToVector3(savedCard.position) : generateCloudPosition(index, records.length),
      rotation: savedCard ? serializableToEuler(savedCard.rotation) : makeInitialRotation(),
      scale: savedCard?.scale ?? 1,
      createdAt: record.createdAt,
      starred: savedCard?.starred ?? false,
    };
  });
}

export function createWorkspaceExport(
  cards: PhotoCard[],
  camera: WorkspaceCameraSnapshot = createDefaultCameraSnapshot(),
): WorkspaceExport {
  return {
    product: 'AirAlbum',
    version: 1,
    cards: cards.map(serializeCard),
    camera,
    createdAt: new Date().toISOString(),
  };
}

export function applyImportedLayout(cards: PhotoCard[], workspace: WorkspaceExport): PhotoCard[] {
  const existing = new Map(cards.map((card) => [card.id, card]));

  return workspace.cards
    .map((layoutCard) => {
      const current = existing.get(layoutCard.id);
      if (!current) {
        return undefined;
      }

      return {
        ...current,
        position: serializableToVector3(layoutCard.position),
        rotation: serializableToEuler(layoutCard.rotation),
        scale: layoutCard.scale,
      };
    })
    .filter((card): card is PhotoCard => Boolean(card));
}

export function createDefaultCameraSnapshot(): WorkspaceCameraSnapshot {
  return {
    position: { x: 0, y: 0, z: 9 },
    target: { x: 0, y: 0, z: -2.2 },
    zoom: 1,
  };
}

export function resetCardsToCloud(cards: PhotoCard[]): PhotoCard[] {
  return cards.map((card, index) => ({
    ...card,
    position: generateCloudPosition(index, cards.length),
    rotation: new Euler(0, 0, 0, 'XYZ'),
    scale: 1,
  }));
}

export function cloneCard(card: PhotoCard): PhotoCard {
  return {
    ...card,
    position: new Vector3(card.position.x, card.position.y, card.position.z),
    rotation: new Euler(card.rotation.x, card.rotation.y, card.rotation.z, card.rotation.order),
  };
}

export function cameraSnapshotFromVectors(position: Vector3, target: Vector3, zoom: number): WorkspaceCameraSnapshot {
  return {
    position: { x: position.x, y: position.y, z: position.z },
    target: { x: target.x, y: target.y, z: target.z },
    zoom,
  };
}
