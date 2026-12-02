import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type { Inspection } from './types';

interface Schema extends DBSchema {
  inspections: { key: string; value: Inspection; indexes: { 'by-date': string } };
  photos: { key: string; value: { id: string; blob: Blob } };
}

let dbp: Promise<IDBPDatabase<Schema>> | null = null;
const db = () =>
  (dbp ??= openDB<Schema>('inspecta-hsec', 1, {
    upgrade(d) {
      d.createObjectStore('inspections', { keyPath: 'id' }).createIndex('by-date', 'date');
      d.createObjectStore('photos', { keyPath: 'id' });
    },
  }));

export const uid = () =>
  (crypto.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`);

export async function listInspections(): Promise<Inspection[]> {
  const all = await (await db()).getAll('inspections');
  return all.sort((a, b) => b.date.localeCompare(a.date));
}
export async function getInspection(id: string) {
  return (await db()).get('inspections', id);
}
export async function saveInspection(i: Inspection) {
  await (await db()).put('inspections', { ...i, updatedAt: Date.now() });
}
export async function bulkSave(items: Inspection[]) {
  const d = await db();
  const tx = d.transaction('inspections', 'readwrite');
  await Promise.all([...items.map((i) => tx.store.put(i)), tx.done]);
}
export async function deleteInspection(id: string) {
  const d = await db();
  const cur = await d.get('inspections', id);
  for (const f of cur?.findings ?? []) if (f.photoId) await d.delete('photos', f.photoId);
  await d.delete('inspections', id);
}
export async function clearInspections(onlyDemo: boolean) {
  const all = await listInspections();
  for (const i of all) if (!onlyDemo || i.demo) await deleteInspection(i.id);
}

export async function savePhoto(id: string, blob: Blob) {
  await (await db()).put('photos', { id, blob });
}
export async function getPhoto(id: string) {
  return (await (await db()).get('photos', id))?.blob;
}
export async function deletePhoto(id: string) {
  await (await db()).delete('photos', id);
}
