import { Request, Response } from 'express';
import prisma from '../lib/prisma';
import { getOrCreateDailyDeal } from '../services/dailyDeal.service';
import { parseFeatures } from '../utils/shopItem';
import { parseId } from '../utils/params';

const itemInclude = {
  category: { include: { parent: true } },
  _count:   { select: { purchaseItems: true } },
} as const;

const categoryInclude = {
  parent:   true,
  children: { select: { id: true, name: true } },
  _count:   { select: { shopItems: true } },
} as const;

const mapItem = (item: { features: string; [key: string]: unknown }) => parseFeatures(item);

export async function getDailyDeal(req: Request, res: Response): Promise<void> {
  if (!req.user?.isAdmin) { res.status(403).json({ success: false, message: 'Forbidden.' }); return; }

  const deal = await getOrCreateDailyDeal();
  if (!deal) { res.status(404).json({ success: false, message: 'No deal available.' }); return; }

  res.json({
    success: true,
    data: {
      shopItemId:       deal.shopItemId,
      itemName:         deal.shopItem.name,
      bonusYabbieCoins: deal.bonusYabbieCoins,
      date:             deal.date,
    },
  });
}

export async function getAdminItems(req: Request, res: Response): Promise<void> {
  if (!req.user?.isAdmin) { res.status(403).json({ success: false, message: 'Forbidden.' }); return; }

  const items = await prisma.shopItem.findMany({ include: itemInclude, orderBy: { id: 'asc' } });
  res.json({ success: true, data: items.map(mapItem) });
}

export async function createItem(req: Request, res: Response): Promise<void> {
  if (!req.user?.isAdmin) { res.status(403).json({ success: false, message: 'Forbidden.' }); return; }

  const {
    name, price, description, features, imageName, maxQuantity, quantityPercentDelimeter,
    isNew, isHot, isTombolaOnly, drVoucherAmount, categoryId,
  } = req.body as {
    name: string; price: number; description?: string; features?: string[];
    imageName: string; maxQuantity: number; quantityPercentDelimeter?: number;
    isNew?: boolean; isHot?: boolean; isTombolaOnly?: boolean;
    drVoucherAmount?: number; categoryId?: number;
  };

  const item = await prisma.shopItem.create({
    data: {
      name:                     name.trim(),
      price,
      description:              description?.trim() || null,
      features:                 JSON.stringify(features ?? []),
      imageName:                imageName.trim(),
      maxQuantity,
      quantityPercentDelimeter: quantityPercentDelimeter ?? 50,
      isNew:                    isNew ?? false,
      isHot:                    isHot ?? false,
      isTombolaOnly:            isTombolaOnly ?? false,
      drVoucherAmount:          drVoucherAmount ?? null,
      categoryId:               categoryId ?? null,
    },
    include: itemInclude,
  });
  res.status(201).json({ success: true, data: mapItem(item) });
}

export async function updateItem(req: Request, res: Response): Promise<void> {
  if (!req.user?.isAdmin) { res.status(403).json({ success: false, message: 'Forbidden.' }); return; }

  const id = parseId(req.params.itemId);
  if (id === null) { res.status(400).json({ success: false, message: 'Invalid item ID.' }); return; }

  const existing = await prisma.shopItem.findUnique({ where: { id } });
  if (!existing) { res.status(404).json({ success: false, message: 'Item not found.' }); return; }

  const {
    name, price, description, features, imageName, maxQuantity, quantityPercentDelimeter,
    isNew, isHot, isTombolaOnly, drVoucherAmount, categoryId,
  } = req.body as {
    name?: string; price?: number; description?: string; features?: string[];
    imageName?: string; maxQuantity?: number; quantityPercentDelimeter?: number;
    isNew?: boolean; isHot?: boolean; isTombolaOnly?: boolean;
    drVoucherAmount?: number | null; categoryId?: number | null;
  };

  const item = await prisma.shopItem.update({
    where: { id },
    data: {
      ...(name                     !== undefined ? { name: name.trim() }                       : {}),
      ...(price                    !== undefined ? { price }                                    : {}),
      ...(description              !== undefined ? { description: description?.trim() || null } : {}),
      ...(features                 !== undefined ? { features: JSON.stringify(features) }       : {}),
      ...(imageName                !== undefined ? { imageName: imageName.trim() }              : {}),
      ...(maxQuantity              !== undefined ? { maxQuantity }                              : {}),
      ...(quantityPercentDelimeter !== undefined ? { quantityPercentDelimeter }                 : {}),
      ...(isNew                    !== undefined ? { isNew }                                    : {}),
      ...(isHot                    !== undefined ? { isHot }                                    : {}),
      ...(isTombolaOnly            !== undefined ? { isTombolaOnly }                            : {}),
      ...('drVoucherAmount' in req.body ? { drVoucherAmount: drVoucherAmount ?? null } : {}),
      ...('categoryId'      in req.body ? { categoryId:      categoryId      ?? null } : {}),
    },
    include: itemInclude,
  });
  res.json({ success: true, data: mapItem(item) });
}

export async function deleteItem(req: Request, res: Response): Promise<void> {
  if (!req.user?.isAdmin) { res.status(403).json({ success: false, message: 'Forbidden.' }); return; }

  const id = parseId(req.params.itemId);
  if (id === null) { res.status(400).json({ success: false, message: 'Invalid item ID.' }); return; }

  const purchaseCount = await prisma.purchaseItem.count({ where: { shopItemId: id } });
  if (purchaseCount > 0) {
    res.status(409).json({ success: false, message: `Item has been purchased ${purchaseCount} time(s) and cannot be deleted.` });
    return;
  }

  const existing = await prisma.shopItem.findUnique({ where: { id } });
  if (!existing) { res.status(404).json({ success: false, message: 'Item not found.' }); return; }

  await prisma.shopItem.delete({ where: { id } });
  res.json({ success: true, data: { id } });
}

export async function getAdminCategories(req: Request, res: Response): Promise<void> {
  if (!req.user?.isAdmin) { res.status(403).json({ success: false, message: 'Forbidden.' }); return; }

  const cats = await prisma.category.findMany({ include: categoryInclude, orderBy: { id: 'asc' } });
  res.json({ success: true, data: cats });
}

export async function createCategory(req: Request, res: Response): Promise<void> {
  if (!req.user?.isAdmin) { res.status(403).json({ success: false, message: 'Forbidden.' }); return; }

  const { name, iconName, description, parentId } = req.body as {
    name: string; iconName?: string; description?: string; parentId?: number;
  };

  const cat = await prisma.category.create({
    data: {
      name:        name.trim(),
      iconName:    iconName?.trim() || null,
      description: description?.trim() || null,
      parentId:    parentId ?? null,
    },
    include: categoryInclude,
  });
  res.status(201).json({ success: true, data: cat });
}

export async function updateCategory(req: Request, res: Response): Promise<void> {
  if (!req.user?.isAdmin) { res.status(403).json({ success: false, message: 'Forbidden.' }); return; }

  const id = parseId(req.params.categoryId);
  if (id === null) { res.status(400).json({ success: false, message: 'Invalid category ID.' }); return; }

  const existing = await prisma.category.findUnique({ where: { id } });
  if (!existing) { res.status(404).json({ success: false, message: 'Category not found.' }); return; }

  const { name, iconName, description, parentId } = req.body as {
    name?: string; iconName?: string; description?: string; parentId?: number | null;
  };

  const cat = await prisma.category.update({
    where: { id },
    data: {
      ...(name        !== undefined ? { name: name.trim() }                     : {}),
      ...(iconName    !== undefined ? { iconName: iconName?.trim() || null }    : {}),
      ...(description !== undefined ? { description: description?.trim() || null } : {}),
      ...('parentId' in req.body    ? { parentId: parentId ?? null }            : {}),
    },
    include: categoryInclude,
  });
  res.json({ success: true, data: cat });
}

export async function deleteCategory(req: Request, res: Response): Promise<void> {
  if (!req.user?.isAdmin) { res.status(403).json({ success: false, message: 'Forbidden.' }); return; }

  const id = parseId(req.params.categoryId);
  if (id === null) { res.status(400).json({ success: false, message: 'Invalid category ID.' }); return; }

  const [itemCount, childCount] = await Promise.all([
    prisma.shopItem.count({ where: { categoryId: id } }),
    prisma.category.count({ where: { parentId:   id } }),
  ]);
  if (itemCount > 0 || childCount > 0) {
    res.status(409).json({ success: false, message: `Cannot delete: ${itemCount} item(s) and ${childCount} subcategory/ies assigned.` });
    return;
  }

  const existing = await prisma.category.findUnique({ where: { id } });
  if (!existing) { res.status(404).json({ success: false, message: 'Category not found.' }); return; }

  await prisma.category.delete({ where: { id } });
  res.json({ success: true, data: { id } });
}

export async function getAccessCodes(_req: Request, res: Response): Promise<void> {
  const codes = await prisma.accessCode.findMany({
    include: { user: { select: { id: true, username: true } } },
    orderBy: { createdAt: 'desc' },
  });
  res.json({ success: true, data: codes });
}

export async function createAccessCode(req: Request, res: Response): Promise<void> {
  const { code, isAdmin = false } = req.body as { code: string; isAdmin?: boolean };
  try {
    const newCode = await prisma.accessCode.create({
      data:    { code: code.trim().toUpperCase(), isAdmin: Boolean(isAdmin) },
      include: { user: { select: { id: true, username: true } } },
    });
    res.json({ success: true, data: newCode });
  } catch (e: any) {
    if (e?.code === 'P2002') {
      res.status(409).json({ success: false, message: 'Code already exists.' });
    } else {
      throw e;
    }
  }
}
