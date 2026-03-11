import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import apiRouter from './routes/index';
import { errorHandler } from './middleware/errorHandler';

const app = express();

app.use(helmet());
app.use(cors({
  origin: ['https://lowlevel-metin2.de', 'https://www.lowlevel-metin2.de', 'http://localhost:5173'],
  credentials: true,
}));
app.use(express.json());

app.use('/api', apiRouter);

app.get('/health', (_req, res) => {
  res.json({ status: 'ok' });
});

app.use(errorHandler);

export default app;
