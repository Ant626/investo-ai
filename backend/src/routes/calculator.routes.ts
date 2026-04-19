import { Router, Request, Response } from 'express';
import { calculateInvestment } from '../services/investment-calculator.service';
import { AnalysisRequest } from '../types';

export const calculatorRouter = Router();

calculatorRouter.post('/calculate', (req: Request, res: Response) => {
  const body = req.body as AnalysisRequest;

  if (!body?.property || !body?.assumptions) {
    res.status(400).json({ error: 'Request body must include property and assumptions' });
    return;
  }

  const { property, assumptions } = body;

  if (!property.listingPrice || property.listingPrice <= 0) {
    res.status(400).json({ error: 'property.listingPrice must be a positive number' });
    return;
  }

  const analysis = calculateInvestment(property, assumptions);
  res.json(analysis);
});
