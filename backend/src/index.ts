import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import { propertyRouter } from './routes/property.routes';
import { calculatorRouter } from './routes/calculator.routes';

const app = express();
const PORT = parseInt(process.env['PORT'] || '3000');

app.use(cors());
app.use(express.json());

app.use('/api/property', propertyRouter);
app.use('/api', calculatorRouter);

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

app.listen(PORT, () => {
  console.log(`investo-ai backend running on http://localhost:${PORT}`);
});
