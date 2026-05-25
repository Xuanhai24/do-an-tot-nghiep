import type { NextFunction, Request, Response } from 'express';
import { z } from 'zod';

export function notFoundHandler(_req: Request, res: Response): void {
  res.status(404).json({ message: 'Route not found' });
}

export function errorHandler(
  error: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction,
): void {
  if (error instanceof z.ZodError) {
    res.status(400).json({
      message: 'Validation failed',
      issues: error.issues,
    });
    return;
  }

  if (error instanceof SyntaxError && 'body' in error) {
    res.status(400).json({ message: 'Invalid JSON payload' });
    return;
  }

  console.error(error);
  res.status(500).json({ message: 'Internal server error' });
}
