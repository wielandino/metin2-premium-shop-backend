import { PrismaClient, Prisma } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding database...');

  const highlights = await prisma.category.upsert({
    where: { id: 1 },
    update: {},
    create: { name: 'Highlights', iconName: 'highlights_icon' },
  });

  const veredeln = await prisma.category.upsert({
    where: { id: 2 },
    update: {},
    create: { name: 'Veredeln & Verbessern', iconName: 'upgrade_icon' },
  });

  const kosmetik = await prisma.category.upsert({
    where: { id: 3 },
    update: {},
    create: { name: 'Kosmetik', iconName: 'cosmetic_icon' },
  });

  const character = await prisma.category.upsert({
    where: { id: 4 },
    update: {},
    create: { name: 'Charakter', iconName: 'character_icon' },
  });

  const metinplus = await prisma.category.upsert({
    where: { id: 5 },
    update: {},
    create: { name: 'Metin+', parentId: highlights.id },
  });

  const reduziert = await prisma.category.upsert({
    where: { id: 6 },
    update: {},
    create: { name: 'Reduziert', parentId: highlights.id },
  });

  const offers = await prisma.category.upsert({
    where: { id: 7 },
    update: {},
    create: { name: 'Offers', parentId: highlights.id },
  });

  await prisma.category.upsert({
    where: { id: 8 },
    update: {},
    create: { name: 'Pakete', parentId: highlights.id },
  });

  await prisma.category.upsert({
    where: { id: 9 },
    update: {},
    create: { name: 'Veredelungssteine', parentId: veredeln.id },
  });

  await prisma.category.upsert({
    where: { id: 10 },
    update: {},
    create: { name: 'Segensschriftrollen', parentId: veredeln.id },
  });

  await prisma.category.upsert({
    where: { id: 11 },
    update: {},
    create: { name: 'Kostüme', parentId: kosmetik.id },
  });

  console.log('Created 11 categories');

  const passierschein = await prisma.shopItem.upsert({
    where: { id: 1 },
    update: {},
    create: {
      name: 'Passierschein',
      price: 6,
      description: 'Mit diesem Passierschein steht deinen Dungeon-Abenteuern nichts mehr im Wege.',
      features: JSON.stringify(['Ermöglicht das Betreten einer weiteren Ebene', 'Nicht handelbar']),
      imageName: 'passierschein',
      maxQuantity: 14,
      quantityPercentDelimeter: 7,
      isNew: false,
      isHot: true,
      categoryId: metinplus.id,
    },
  });

  const drGutschein = await prisma.shopItem.upsert({
    where: { id: 2 },
    update: { isTombolaOnly: true, drVoucherAmount: 50 },
    create: {
      name: 'DR-Gutschein (50)',
      price: 80,
      description: 'Mit diesem Gutschein im Wert von 50 Drachenmünzen treibst du den Yang-Umsatz in astronomische Höhen!',
      features: JSON.stringify(['Gutschein im Wert von 50 DR', 'Begrenzte Laufzeit']),
      imageName: 'drgutschein',
      maxQuantity: 1,
      quantityPercentDelimeter: 0,
      isNew: false,
      isHot: true,
      isTombolaOnly: true,
      drVoucherAmount: 50,
      categoryId: reduziert.id,
    },
  });

  const schmuckschatulle = await prisma.shopItem.upsert({
    where: { id: 3 },
    update: {},
    create: {
      name: 'Schmuckschatulle',
      price: 99,
      description: 'Du willst noch schneller stärker werden? Schau in die Schatulle!',
      features: JSON.stringify(['Zufallstruhe', 'Chance auf Ring, Amulett, Lolli oder Trank']),
      imageName: 'schmuckschatulle',
      maxQuantity: 1,
      quantityPercentDelimeter: 0,
      isNew: true,
      isHot: true,
      categoryId: offers.id,
    },
  });

  const verzaubern = await prisma.shopItem.upsert({
    where: { id: 4 },
    update: {},
    create: {
      name: 'Gegenstand verzaubern',
      price: 15,
      description: 'Tausche mithilfe von Gegenstand verzaubern die bisherigen Boni eines deiner Ausrüstungsgegenstände gegen die gleiche Anzahl neuer Boni aus.',
      features: JSON.stringify(['Tauscht 1x Boni eines Items gegen zufällige neue aus', 'Gilt nur für die Boni 1-5']),
      imageName: 'verzaubern',
      maxQuantity: 50,
      quantityPercentDelimeter: 10,
      isNew: false,
      isHot: false,
      categoryId: highlights.id,
    },
  });

  const segi = await prisma.shopItem.upsert({
    where: { id: 5 },
    update: {},
    create: {
      name: 'Segensschriftrolle',
      price: 25,
      description: 'Diese Schriftrolle schützt dein Item vor dem Zerbrechen.',
      features: JSON.stringify(['Verhindert Itemverlust bei gescheiterter Veredelung', 'Einmaliger Gebrauch']),
      imageName: 'segi',
      maxQuantity: 20,
      quantityPercentDelimeter: 5,
      isNew: false,
      isHot: true,
      categoryId: highlights.id,
    },
  });

  const atlantis = await prisma.shopItem.upsert({
    where: { id: 6 },
    update: {},
    create: {
      name: 'Atlantiskrieger+',
      price: 199,
      description: 'Eine schlachtenerprobte Rüstung für alle mächtigen Krieger der Tiefen.',
      features: JSON.stringify(['1 bis 3 zufällige Boni', 'Kostüm mit Set-Bonus', 'Kostüm für männliche Charaktere', 'Begrenzte Laufzeit ab Kauf']),
      imageName: 'atlantisbrust',
      maxQuantity: 1,
      quantityPercentDelimeter: 0,
      isNew: true,
      isHot: true,
      categoryId: highlights.id,
    },
  });

  const ahnen = await prisma.shopItem.upsert({
    where: { id: 7 },
    update: {},
    create: {
      name: 'Ahnenwächter-Schwert+',
      price: 299,
      description: '',
      features: JSON.stringify(['Exklusiver Inhalt', 'Begrenzte Verfügbarkeit']),
      imageName: 'ahnenwaechterschwert',
      maxQuantity: 1,
      quantityPercentDelimeter: 0,
      isNew: true,
      isHot: true,
      categoryId: highlights.id,
    },
  });

  console.log('Created 7 Items');

  type TombolaRow = Prisma.TombolaItemCreateManyInput;

  // Tier 1
  const tier1: TombolaRow[] = [
    { tier: 1, shopItemId: passierschein.id, weight: 25 },
    { tier: 1, shopItemId: verzaubern.id,    weight: 25 },
    { tier: 1, shopItemId: segi.id,          weight: 20 },
    { tier: 1, shopItemId: drGutschein.id,   weight: 10 },
    { tier: 1, isPenalty: true, penaltyText: 'Pech gehabt!',    weight: 10 },
    { tier: 1, isPenalty: true, penaltyText: 'Nichts gewonnen', weight: 10 },
  ];

  // Tier 2
  const tier2: TombolaRow[] = [
    { tier: 2, shopItemId: schmuckschatulle.id, weight: 20 },
    { tier: 2, shopItemId: segi.id,             weight: 15 },
    { tier: 2, shopItemId: atlantis.id,         weight: 10 },
    { tier: 2, shopItemId: drGutschein.id,      weight:  8 },
    { tier: 2, isPenalty: true, penaltyText: 'Leider verloren!',   weight: 20 },
    { tier: 2, isPenalty: true, penaltyText: 'Kein Gewinn',        weight: 17 },
    { tier: 2, isPenalty: true, penaltyText: 'Versuch es nochmal', weight: 10 },
  ];

  // Tier 3
  const tier3: TombolaRow[] = [
    { tier: 3, shopItemId: ahnen.id,            weight:  8 },
    { tier: 3, shopItemId: atlantis.id,         weight:  7 },
    { tier: 3, shopItemId: drGutschein.id,      weight: 15 },
    { tier: 3, shopItemId: schmuckschatulle.id, weight: 10 },
    { tier: 3, isPenalty: true, penaltyText: 'Alles verloren!', weight: 25 },
    { tier: 3, isPenalty: true, penaltyText: 'Großes Pech!',    weight: 20 },
    { tier: 3, isPenalty: true, penaltyText: 'Nichts gewonnen', weight: 15 },
  ];

  await prisma.tombolaSpin.deleteMany({});
  await prisma.tombolaItem.deleteMany({});
  await prisma.tombolaItem.createMany({ data: [...tier1, ...tier2, ...tier3] });

  console.log('Created 20 Tombola Items');

  const accessCodes = [
    'GUILD-A1B2', 'GUILD-C3D4', 'GUILD-E5F6', 'GUILD-G7H8', 'GUILD-I9J0',
    'GUILD-K1L2', 'GUILD-M3N4', 'GUILD-O5P6', 'GUILD-Q7R8', 'GUILD-S9T0',
    'GUILD-U1V2', 'GUILD-W3X4', 'GUILD-Y5Z6', 'GUILD-AA11', 'GUILD-BB22',
  ];

  for (const code of accessCodes) {
    await prisma.accessCode.upsert({
      where: { code },
      update: {},
      create: { code },
    });
  }

  const adminCodes = ['ADMIN-0001', 'ADMIN-0002', 'ADMIN-0003'];

  for (const code of adminCodes) {
    await prisma.accessCode.upsert({
      where: { code },
      update: {},
      create: { code, isAdmin: true },
    });
  }

  console.log(`Created ${accessCodes.length} Guild Codes + ${adminCodes.length} Admin Codes`);
  console.log('\nSeeding done!');
}

main()
  .catch(e => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
