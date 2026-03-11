import { Request, Response } from 'express';
import prisma from '../lib/prisma';
import { parseFeatures } from '../utils/shopItem';

const itemInclude = {
  category: { include: { parent: true } },
};

type RawCategory = {
  id: number; name: string; iconName: string | null; description: string | null; parentId: number | null;
  parent?: RawCategory | null;
};

const mapCategory = (cat: RawCategory): object => ({
  id:   cat.id,
  name: cat.name,
  ...(cat.iconName    != null ? { iconName:       cat.iconName }        : {}),
  ...(cat.description != null ? { description:    cat.description }     : {}),
  ...(cat.parent               ? { parentCategory: mapCategory(cat.parent) } : {}),
});

const mapItem = (item: { features: string; category?: RawCategory | null; [key: string]: unknown }) => ({
  ...parseFeatures(item),
  ...(item.category ? { category: mapCategory(item.category) } : {}),
});

export const getShopItems = async (req: Request, res: Response): Promise<void> => {
  const { categoryId } = req.query;

  const where = {
    isTombolaOnly: false,
    ...(categoryId
      ? {
          OR: [
            { categoryId: Number(categoryId) },
            { category: { parentId: Number(categoryId) } },
          ],
        }
      : {}),
  };

  const items = await prisma.shopItem.findMany({ where, include: itemInclude });
  res.json({ success: true, data: items.map(mapItem) });
};

export const getShopItemById = async (req: Request, res: Response): Promise<void> => {
  const item = await prisma.shopItem.findUnique({
    where:   { id: Number(req.params.id) },
    include: itemInclude,
  });

  if (!item) {
    res.status(404).json({ success: false, message: 'Item not found.' });
    return;
  }

  res.json({ success: true, data: mapItem(item) });
};
