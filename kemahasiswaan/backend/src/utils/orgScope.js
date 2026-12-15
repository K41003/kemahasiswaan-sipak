import { HttpError } from './HttpError.js';

// Ketua BPH: otomatis organisasinya sendiri. Waka III: wajib menyebut organisasi (hanya baca).
export function orgIdOf(req) {
  if (req.user.role === 'WAKA3') {
    const id = Number(req.query.organizationId);
    if (!Number.isInteger(id) || id < 1) throw new HttpError(422, 'Organisasi wajib dipilih.');
    return id;
  }
  if (!req.user.organizationId) throw new HttpError(403, 'Akun Anda tidak terhubung ke organisasi.');
  return req.user.organizationId;
}
