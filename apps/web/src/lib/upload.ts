import { supabase } from './supabase';

/** Shrink a phone photo to at most `max` px on the long side, as JPEG. Keeps uploads small and fast. */
export async function shrink(file: File, max = 1600): Promise<Blob> {
  const bmp = await createImageBitmap(file).catch(() => null);
  if (!bmp) return file;
  const k = Math.min(1, max / Math.max(bmp.width, bmp.height)); const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
  c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height); bmp.close?.();
  return await new Promise<Blob>((res) => c.toBlob(b => res(b || file), 'image/jpeg', 0.85));
}

/** Upload to the family's private folder; returns the storage path. */
export async function uploadFamilyPhoto(fid: string, file: File, kind: 'scan' | 'ref', max?: number) {
  const blob = await shrink(file, max); const path = `${fid}/${kind}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.jpg`;
  const { error } = await supabase.storage.from('uploads').upload(path, blob, { contentType: 'image/jpeg', upsert: false });
  if (error) throw error; return path;
}

/** Opens the camera or photo picker and resolves with the chosen file (or null). */
export function pickPhoto(from: 'camera' | 'gallery' = 'gallery'): Promise<File | null> {
  return new Promise(res => { const i = document.createElement('input'); i.type = 'file'; i.accept = 'image/*'; if (from === 'camera') i.setAttribute('capture', 'environment');
    i.onchange = () => res(i.files?.[0] ?? null); i.addEventListener('cancel', () => res(null)); i.click() });
}
