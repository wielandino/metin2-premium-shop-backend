import type { Category } from '../models/Category';
import type { ShopItem } from '../models/ShopItem';
import type { TombolaItem } from '../models/TombolaItem';

// ── Categories ────────────────────────────────────────────────────────────────

export const HIGHLIGHTS_CATEGORY: Category = { id: 24, name: 'Highlights', iconName: 'highlights_icon' };
export const VEREDELN_CATEGORY: Category   = { id: 25, name: 'Veredeln & Verbessern', iconName: 'upgrade_icon' };
export const KOSMETIK_CATEGORY: Category   = { id: 26, name: 'Kosmetik', iconName: 'cosmetic_icon' };
export const CHARACTER_CATEGORY: Category  = { id: 27, name: 'Charakter', iconName: 'character_icon' };

export const METINPLUS_CATEGORY: Category       = { id: 34, name: 'Metin+',              parentCategory: HIGHLIGHTS_CATEGORY };
export const REDUZIERT_CATEGORY: Category       = { id: 35, name: 'Reduziert',            parentCategory: HIGHLIGHTS_CATEGORY };
export const OFFERS_CATEGORY: Category          = { id: 36, name: 'Offers',               parentCategory: HIGHLIGHTS_CATEGORY };
export const PAKETE_CATEGORY: Category          = { id: 37, name: 'Pakete',               parentCategory: HIGHLIGHTS_CATEGORY };
export const VEREDELUNGSSTEINE_CATEGORY: Category  = { id: 44, name: 'Veredelungssteine', parentCategory: VEREDELN_CATEGORY };
export const SEGENSSCHRIFTROLLEN_CATEGORY: Category = { id: 45, name: 'Segensschriftrollen', parentCategory: VEREDELN_CATEGORY };
export const KOSTUEME_CATEGORY: Category        = { id: 54, name: 'Kostüme',              parentCategory: KOSMETIK_CATEGORY };

export const mockCategories: Category[] = [
  HIGHLIGHTS_CATEGORY,
  VEREDELN_CATEGORY,
  KOSMETIK_CATEGORY,
  CHARACTER_CATEGORY,
  METINPLUS_CATEGORY,
  REDUZIERT_CATEGORY,
  OFFERS_CATEGORY,
  PAKETE_CATEGORY,
  VEREDELUNGSSTEINE_CATEGORY,
  SEGENSSCHRIFTROLLEN_CATEGORY,
  KOSTUEME_CATEGORY,
];

export const mockShopItems: ShopItem[] = [
  {
    id: 24,
    name: 'Passierschein',
    price: 6,
    description: 'Mit diesem Passierschein steht deinen Dungeon-Abenteuern nichts mehr im Wege.',
    features: ['Ermöglicht das Betreten einer weiteren Ebene', 'Nicht handelbar'],
    category: METINPLUS_CATEGORY,
    imageName: 'passierschein',
    maxQuantity: 14,
    quantityPercentDelimeter: 7,
    isNew: false,
    isHot: true,
  },
  {
    id: 25,
    name: 'DR-Gutschein (50)',
    price: 80,
    description: 'Mit diesem Gutschein im Wert von 50 Drachenmünzen treibst du den Yang-Umsatz in astronomische Höhen!',
    features: ['Gutschein im Wert von 50 DR', 'Begrenzte Laufzeit'],
    category: REDUZIERT_CATEGORY,
    imageName: 'drgutschein',
    maxQuantity: 1,
    quantityPercentDelimeter: 0,
    isNew: false,
    isHot: true,
  },
  {
    id: 26,
    name: 'Schmuckschatulle',
    price: 99,
    description: 'Du willst noch schneller stärker werden? Schau in die Schatulle!',
    features: ['Zufallstruhe', 'Chance auf Ring, Amulett, Lolli oder Trank'],
    category: OFFERS_CATEGORY,
    imageName: 'schmuckschatulle',
    maxQuantity: 1,
    quantityPercentDelimeter: 0,
    isNew: true,
    isHot: true,
  },
  {
    id: 28,
    name: 'Gegenstand verzaubern',
    price: 15,
    description: 'Tausche mithilfe von Gegenstand verzaubern die bisherigen Boni eines deiner Ausrüstungsgegenstände gegen die gleiche Anzahl neuer Boni aus.',
    features: ['Tauscht 1x Boni eines Items gegen zufällige neue aus', 'Gilt nur für die Boni 1-5'],
    category: HIGHLIGHTS_CATEGORY,
    imageName: 'verzaubern',
    maxQuantity: 50,
    quantityPercentDelimeter: 10,
    isNew: false,
    isHot: false,
  },
  {
    id: 29,
    name: 'Segensschriftrolle',
    price: 25,
    description: 'Diese Schriftrolle schützt dein Item vor dem Zerbrechen.',
    features: ['Verhindert Itemverlust bei gescheiterter Veredelung', 'Einmaliger Gebrauch'],
    category: HIGHLIGHTS_CATEGORY,
    imageName: 'segi',
    maxQuantity: 20,
    quantityPercentDelimeter: 5,
    isNew: false,
    isHot: true,
  },
  {
    id: 30,
    name: 'Atlantiskrieger+',
    price: 199,
    description: 'Eine schlachtenerprobte Rüstung für alle mächtigen Krieger der Tiefen.',
    features: ['1 bis 3 zufällige Boni', 'Kostüm mit Set-Bonus', 'Kostüm für männliche Charaktere', 'Begrenzte Laufzeit ab Kauf'],
    category: HIGHLIGHTS_CATEGORY,
    imageName: 'atlantisbrust',
    maxQuantity: 1,
    quantityPercentDelimeter: 0,
    isNew: true,
    isHot: true,
  },
  {
    id: 31,
    name: 'Ahnenwächter-Schwert+',
    price: 299,
    description: '',
    features: ['Exklusiver Inhalt', 'Begrenzte Verfügbarkeit'],
    category: HIGHLIGHTS_CATEGORY,
    imageName: 'ahnenwaechterschwert',
    maxQuantity: 1,
    quantityPercentDelimeter: 0,
    isNew: true,
    isHot: true,
  },
];

const [passierschein, drGutschein, schmuckschatulle, verzaubern, segi, atlantis, ahnen] = mockShopItems;

export const tombolaTier1Items: TombolaItem[] = [
  { shopItem: passierschein,   weight: 25 },
  { shopItem: verzaubern,      weight: 25 },
  { shopItem: segi,            weight: 20 },
  { shopItem: drGutschein,     weight: 10 },
  { isPenalty: true, penaltyText: 'Pech gehabt!',    weight: 10 },
  { isPenalty: true, penaltyText: 'Nichts gewonnen', weight: 10 },
];

export const tombolaTier2Items: TombolaItem[] = [
  { shopItem: schmuckschatulle, weight: 20 },
  { shopItem: segi,             weight: 15 },
  { shopItem: atlantis,         weight: 10 },
  { shopItem: drGutschein,      weight:  8 },
  { isPenalty: true, penaltyText: 'Leider verloren!',    weight: 20 },
  { isPenalty: true, penaltyText: 'Kein Gewinn',         weight: 17 },
  { isPenalty: true, penaltyText: 'Versuch es nochmal',  weight: 10 },
];

export const tombolaTier3Items: TombolaItem[] = [
  { shopItem: ahnen,            weight:  8 },
  { shopItem: atlantis,         weight:  7 },
  { shopItem: drGutschein,      weight: 15 },
  { shopItem: schmuckschatulle, weight: 10 },
  { isPenalty: true, penaltyText: 'Alles verloren!', weight: 25 },
  { isPenalty: true, penaltyText: 'Großes Pech!',    weight: 20 },
  { isPenalty: true, penaltyText: 'Nichts gewonnen', weight: 15 },
];
