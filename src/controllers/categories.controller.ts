import { Request, Response } from 'express';
import prisma from '../lib/prisma';

export const getCategories = async (_req: Request, res: Response): Promise<void> => {
  const categories = await prisma.category.findMany({ include: { parent: true } });
  res.json({ success: true, data: categories });
};

export const getCategoryById = async (req: Request, res: Response): Promise<void> => {
  const category = await prisma.category.findUnique({
    where:   { id: Number(req.params.id) },
    include: { parent: true, children: true },
  });

  if (!category) {
    res.status(404).json({ success: false, message: 'Category not found.' });
    return;
  }

  res.json({ success: true, data: category });
};
