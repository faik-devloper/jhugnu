import { Character } from '../types/game';
import { normalizeBaseAssetUrl, withBase } from './assets';

const DB_NAME = 'jugnu_udaan_db';
const DB_VERSION = 1;
const STORE_NAME = 'characters';
const FALLBACK_STORAGE_KEY = 'jugnu_udaan_characters_v1';
export const SELECTED_CHARACTER_KEY = 'jugnu_udaan_selected_char';
const INITIALIZED_FLAG_KEY = 'jugnu_udaan_chars_seeded_v1';

export const STARTER_CHARACTERS: Character[] = [
  {
    id: 'starter-1',
    name: 'Kaif',
    photoUrl: withBase('assets/aistudio/image_6d2d1021.png'),
    createdAt: 1,
    isDefault: true,
  },
  {
    id: 'starter-2',
    name: 'Ayaan',
    photoUrl: withBase('assets/aistudio/image_212588cb.png'),
    createdAt: 2,
    isDefault: true,
  },
  {
    id: 'starter-3',
    name: 'Zaid',
    photoUrl: withBase('assets/aistudio/image_22827b6f.png'),
    createdAt: 3,
    isDefault: true,
  },
];

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB not supported'));
      return;
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Failed to open database'));
  });
}

async function readFromIdb(): Promise<Character[]> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const store = tx.objectStore(STORE_NAME);
    const req = store.getAll();
    req.onsuccess = () => {
      const items = (req.result as Character[]) ?? [];
      items.sort((a, b) => a.createdAt - b.createdAt);
      resolve(items);
    };
    req.onerror = () => reject(req.error ?? new Error('Failed to read characters'));
    tx.oncomplete = () => db.close();
  });
}

async function writeToIdb(characters: Character[]): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    store.clear();
    for (const ch of characters) {
      store.put(ch);
    }
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error ?? new Error('Failed to save characters'));
    };
  });
}

function readFromLocalStorage(): Character[] {
  try {
    const raw = localStorage.getItem(FALLBACK_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is Character =>
        Boolean(item) &&
        typeof item.id === 'string' &&
        typeof item.name === 'string' &&
        typeof item.photoUrl === 'string',
    );
  } catch {
    return [];
  }
}

function writeToLocalStorage(characters: Character[]): void {
  try {
    localStorage.setItem(FALLBACK_STORAGE_KEY, JSON.stringify(characters));
  } catch {
    // Ignore quota errors on fallback storage
  }
}

export async function loadCharacters(): Promise<Character[]> {
  let stored: Character[] = [];
  try {
    stored = await readFromIdb();
  } catch {
    stored = readFromLocalStorage();
  }

  if (stored.length > 0) {
    return stored.map((ch) => ({
      ...ch,
      photoUrl: normalizeBaseAssetUrl(ch.photoUrl),
    }));
  }

  let alreadySeeded = false;
  try {
    alreadySeeded = localStorage.getItem(INITIALIZED_FLAG_KEY) === 'true';
  } catch {
    alreadySeeded = false;
  }

  if (!alreadySeeded) {
    await saveCharacters(STARTER_CHARACTERS);
    try {
      localStorage.setItem(INITIALIZED_FLAG_KEY, 'true');
    } catch {
      // Ignore
    }
    return STARTER_CHARACTERS;
  }

  return [];
}

let writeQueue: Promise<void> = Promise.resolve();

export function saveCharacters(characters: Character[]): Promise<void> {
  const snapshot = characters.map((c) => ({ ...c }));
  writeQueue = writeQueue
    .catch(() => undefined)
    .then(async () => {
      try {
        localStorage.setItem(INITIALIZED_FLAG_KEY, 'true');
      } catch {
        // Ignore
      }
      try {
        await writeToIdb(snapshot);
      } catch {
        writeToLocalStorage(snapshot);
      }
    });
  return writeQueue;
}

export function getStoredSelectedCharacterId(): string | null {
  try {
    return localStorage.getItem(SELECTED_CHARACTER_KEY);
  } catch {
    return null;
  }
}

export function setStoredSelectedCharacterId(id: string): void {
  try {
    localStorage.setItem(SELECTED_CHARACTER_KEY, id);
  } catch {
    // Ignore
  }
}

export async function optimizeUploadedImage(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error(`"${file.name}" is not a valid image file.`);
  }

  const maxRawBytes = 18 * 1024 * 1024;
  if (file.size > maxRawBytes) {
    throw new Error(`"${file.name}" is too large (max 18 MB).`);
  }

  const objectUrl = URL.createObjectURL(file);

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error(`Could not decode "${file.name}".`));
      image.src = objectUrl;
    });

    const size = 256;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Could not process image.');
    }

    const srcMin = Math.min(img.naturalWidth || img.width, img.naturalHeight || img.height);
    const sx = ((img.naturalWidth || img.width) - srcMin) / 2;
    const sy = ((img.naturalHeight || img.height) - srcMin) / 2;

    ctx.drawImage(img, sx, sy, srcMin, srcMin, 0, 0, size, size);

    const dataUrl = canvas.toDataURL('image/jpeg', 0.84);
    if (!dataUrl || dataUrl === 'data:,') {
      throw new Error(`Failed to optimize "${file.name}".`);
    }
    return dataUrl;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export function deriveCharacterName(filename: string, indexFallback: number): string {
  const cleaned = filename
    .replace(/\.[^/.]+$/, '')
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned || /^image\s*\d*$/i.test(cleaned) || /^img\s*\d*$/i.test(cleaned)) {
    return `Player ${indexFallback}`;
  }
  return cleaned.slice(0, 22);
}
