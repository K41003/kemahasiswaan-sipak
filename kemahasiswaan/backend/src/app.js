import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import { env } from './config/env.js';
import routes from './routes/index.js';
import { errorHandler, notFound } from './middleware/error.js';

const app = express();

app.set('trust proxy', 1);
app.use(helmet());
app.use(cors({ origin: env.clientUrl, credentials: false }));
app.use(express.json({ limit: '1mb' }));
if (process.env.NODE_ENV !== 'test') app.use(morgan('dev'));

// Catatan: folder uploads sengaja TIDAK diekspos sebagai static.
// Dokumen hanya bisa diunduh lewat /api/submissions/:id/documents/:docId/download
app.use('/api', routes);
app.use(notFound);
app.use(errorHandler);

export default app;
