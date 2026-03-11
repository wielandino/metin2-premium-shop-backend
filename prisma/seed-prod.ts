import { PrismaClient } from '@prisma/client';

const dev  = new PrismaClient({ datasourceUrl: 'file:./prisma/dev.db' });
const prod = new PrismaClient({ datasourceUrl: 'file:./prisma/prod.db' });

async function main() {
  const categories    = await dev.category.findMany();
  const shopItems     = await dev.shopItem.findMany();
  const tombolaItems  = await dev.tombolaItem.findMany();
  const accessCodes   = await dev.accessCode.findMany({ where: { userId: null } });
  const globalSettings = await dev.globalSetting.findMany();

  const parentCats = categories.filter(c => c.parentId === null);
  const childCats  = categories.filter(c => c.parentId !== null);

  console.log(`  Kategorien:      ${categories.length} (${parentCats.length} Eltern, ${childCats.length} Kinder)`);
  console.log(`  Shop-Items:      ${shopItems.length}`);
  console.log(`  Tombola-Items:   ${tombolaItems.length}`);
  console.log(`  Access-Codes:    ${accessCodes.length}`);
  console.log(`  Global-Settings: ${globalSettings.length}`);

  console.log('\nLeere prod.db …');

  await prod.tombolaItem.deleteMany();
  await prod.shopItem.deleteMany();

  for (const c of childCats)  await prod.category.deleteMany({ where: { id: c.id } });
  for (const c of parentCats) await prod.category.deleteMany({ where: { id: c.id } });
  await prod.accessCode.deleteMany();
  await prod.globalSetting.deleteMany();

  for (const c of parentCats) {
    await prod.category.create({
      data: {
        id:          c.id,
        name:        c.name,
        iconName:    c.iconName,
        description: c.description,
        parentId:    null,
      },
    });
  }
  for (const c of childCats) {
    await prod.category.create({
      data: {
        id:          c.id,
        name:        c.name,
        iconName:    c.iconName,
        description: c.description,
        parentId:    c.parentId,
      },
    });
  }

  for (const item of shopItems) {
    await prod.shopItem.create({
      data: {
        id:                       item.id,
        name:                     item.name,
        price:                    item.price,
        description:              item.description,
        features:                 item.features,
        imageName:                item.imageName,
        maxQuantity:              item.maxQuantity,
        quantityPercentDelimeter: item.quantityPercentDelimeter,
        isNew:                    item.isNew,
        isHot:                    item.isHot,
        isTombolaOnly:            item.isTombolaOnly,
        drVoucherAmount:          item.drVoucherAmount,
        categoryId:               item.categoryId,
      },
    });
  }

  for (const ti of tombolaItems) {
    await prod.tombolaItem.create({
      data: {
        id:          ti.id,
        tier:        ti.tier,
        shopItemId:  ti.shopItemId,
        weight:      ti.weight,
        isPenalty:   ti.isPenalty,
        penaltyText: ti.penaltyText,
      },
    });
  }

  for (const code of accessCodes) {
    await prod.accessCode.create({
      data: {
        id:        code.id,
        code:      code.code,
        isAdmin:   code.isAdmin,
        userId:    null,
        createdAt: code.createdAt,
      },
    });
  }

  for (const s of globalSettings) {
    await prod.globalSetting.create({ data: { key: s.key, value: s.value } });
  }

  console.log('\n Done');
}

main()
  .catch(e => {
    console.error('Fehler beim Seeding:', e);
    process.exit(1);
  })
  .finally(async () => {
    await dev.$disconnect();
    await prod.$disconnect();
  });
