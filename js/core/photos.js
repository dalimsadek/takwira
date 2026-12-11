// Player pictures: the real photo, the 3D avatar, and the generated cartoon.
// Which picture shows where:
//   main picture  = 3D avatar  > photo  > cartoon
//   small badge   = photo if a 3D avatar is the main picture, otherwise the cartoon
import { esc } from './util.js';
import { avatar } from './avatar.js';
import { folderAvatar } from './avatars3d.js';

/**
 * Allowed picture sources:
 *  - photos/<file> and avatars/<file>   files shipped with the app (see README)
 *  - /_blob/<id>                        uploaded from the app to the artifact's asset store
 *  - data:image/...                     small inline copy when the asset store is not available
 *  - https://...                        an image link (2D only: the 3D board cannot draw it)
 */
export function safeSrc(u) {
  if (typeof u !== 'string') return '';
  if (/^(photos|avatars)\/[\w\-. ]+\.(jpe?g|png|webp|gif)$/i.test(u)) return u;
  if (u.startsWith('/_blob/') || u.startsWith('data:image/') || u.startsWith('https://')) return u;
  return '';
}

export const avatar3dSrc = p => safeSrc(p.avatar3d) || folderAvatar(p.name);
export const mainSrc = p => avatar3dSrc(p) || safeSrc(p.photo);
export const cartoonDataUrl = p => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(avatar(p.av));

/** Main picture as HTML: 3D avatar, else photo, else cartoon. */
export function face(p) {
  const u = mainSrc(p);
  return u ? `<img src="${esc(u)}" alt="" loading="lazy">` : avatar(p.av);
}

/** Badge picture as HTML (null when the main picture is already the cartoon). */
export function badge(p) {
  const a = avatar3dSrc(p), ph = safeSrc(p.photo);
  if (a && ph) return `<img src="${esc(ph)}" alt="">`;
  if (a || ph) return avatar(p.av);
  return null;
}

const loadImage = url => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });

/** Photo: crop to a square around the face area. Returns a 400px JPEG blob and a 200px data URL. */
export async function shrink(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = await loadImage(url);
    const side = Math.min(img.naturalWidth, img.naturalHeight);
    const sx = (img.naturalWidth - side) / 2, sy = (img.naturalHeight - side) * 0.3;
    const paint = size => {
      const c = document.createElement('canvas'); c.width = c.height = size;
      c.getContext('2d').drawImage(img, sx, sy, side, side, 0, 0, size, size);
      return c;
    };
    const blob = await new Promise(r => paint(400).toBlob(r, 'image/jpeg', 0.82));
    return { blob, data: paint(200).toDataURL('image/jpeg', 0.74) };
  } finally { URL.revokeObjectURL(url); }
}

/** 3D avatar: keep transparency, fit the whole image in a square. Returns a 512px PNG blob and a 200px data URL. */
export async function shrinkAvatar(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = await loadImage(url);
    const paint = size => {
      const c = document.createElement('canvas'); c.width = c.height = size;
      const k = Math.min(size / img.naturalWidth, size / img.naturalHeight);
      const w = img.naturalWidth * k, h = img.naturalHeight * k;
      c.getContext('2d').drawImage(img, (size - w) / 2, size - h, w, h);
      return c;
    };
    const blob = await new Promise(r => paint(512).toBlob(r, 'image/png'));
    const small = paint(200);
    let data = small.toDataURL('image/webp', 0.85);
    if (!data.startsWith('data:image/webp')) data = small.toDataURL('image/png');
    return { blob, data };
  } finally { URL.revokeObjectURL(url); }
}

/** Save a shrunk picture: asset store when we have it, inline data URL otherwise. */
export async function storePhoto(assets, shrunk) {
  if (assets) {
    try {
      const r = await assets.upload(shrunk.blob);
      return { photo: safeSrc(r.url) || '/_blob/' + r.id, photoId: r.id };
    } catch (e) { /* fall through to inline copy */ }
  }
  return { photo: shrunk.data, photoId: '' };
}

export async function dropPhoto(assets, id) {
  if (assets && id) { try { await assets.delete(id); } catch (e) { /* already gone */ } }
}
