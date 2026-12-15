import fs from 'fs';
import { HttpError } from '../utils/HttpError.js';

export const notFound = (req, res, next) => next(new HttpError(404, 'Endpoint tidak ditemukan.'));

export const errorHandler = (err, req, res, next) => {
  if (req.file) fs.unlink(req.file.path, () => {});
  let status = err.status || 500;
  let message = err.message;

  if (err.code === 'P2002') {
    status = 409;
    message = 'Data sudah terdaftar (nama, NIM, atau email sudah dipakai).';
  } else if (err.type === 'entity.parse.failed') {
    status = 400;
    message = 'Format data tidak valid.';
  }
  if (status === 500) {
    console.error(err);
    message = 'Terjadi kesalahan pada server.';
  }
  res.status(status).json({ message });
};
