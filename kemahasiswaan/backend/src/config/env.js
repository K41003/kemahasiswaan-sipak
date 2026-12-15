import 'dotenv/config';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export const env = {
  port: Number(process.env.PORT) || 5000,
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',
  jwtSecret: process.env.JWT_SECRET,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '8h',
  maxFileMb: Number(process.env.MAX_FILE_MB) || 10,
  // Folder privat: TIDAK pernah di-serve sebagai static
  uploadDir: path.resolve(__dirname, '../../uploads'),
};

if (!env.jwtSecret || env.jwtSecret.length < 16) {
  console.error('JWT_SECRET belum diatur atau terlalu pendek. Periksa file .env (minimal 16 karakter, disarankan 32+).');
  process.exit(1);
}
