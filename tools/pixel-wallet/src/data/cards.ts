import type { CurrencyId } from './currencies';

export type CardId =
  | 'stealth-core'
  | 'ember-pocket'
  | 'jade-premier'
  | 'spun-metal'
  | 'aurum-vertical'
  | 'obsidian-apex';

export type CardFinishId =
  | 'stealth-matte'
  | 'ember-glass'
  | 'jade-aurora'
  | 'metal-silver'
  | 'metal-gold'
  | 'metal-rose'
  | 'aurum-gold'
  | 'aurum-carbon'
  | 'apex-monolith';

export type PurchaseRight =
  | 'matches'
  | 'standard-mints'
  | 'all-mints'
  | 'amber-jade'
  | 'all-gems'
  | 'skins-common'
  | 'skins-epic'
  | 'skins-legendary'
  | 'cars-street'
  | 'cars-sport'
  | 'cars-super'
  | 'cars-hyper'
  | 'founder-vault';

export const PURCHASE_RIGHT_LABELS: Record<PurchaseRight, string> = {
  'matches': 'Match Entries',
  'standard-mints': 'Copper & Silver Mints',
  'all-mints': 'Rose, Platinum & Gold Mints',
  'amber-jade': 'Amber & Jade Gems',
  'all-gems': 'Sapphire, Ruby & Opal',
  'skins-common': 'Common & Rare Wraps',
  'skins-epic': 'Epic Wraps & Rims',
  'skins-legendary': 'Legendary & Prism Wraps',
  'cars-street': 'Street & Drift Cars',
  'cars-sport': 'Sport & Raid Vehicles',
  'cars-super': 'Supercars',
  'cars-hyper': 'Hypercars',
  'founder-vault': 'Founder Editions',
};

export interface CardFinishOption {
  id: CardFinishId;
  label: string;
  swatch: string;
  aura: string;
  auraSecondary: string;
}

export interface CardDef {
  id: CardId;
  name: string;
  subtitle: string;
  tierLabel: string;
  orientation: 'landscape' | 'portrait';
  /** Monthly subscription price in PXC (0 = free card). */
  monthlyPxc: number;
  /** Default daily spend cap in PXC (null = unlimited). */
  defaultDailyLimitPxc: number | null;
  maxDailyLimitPxc: number;
  /** Conversion fee percentage when swapping currencies (0 = free). */
  swapFeePct: number;
  /** Extra free daily match tickets granted on top of base 3 daily matches. */
  bonusDailyMatches: number;
  /** Discount on paid match entry fees (0..1). */
  matchDiscountPct: number;
  /** Cashback percentage in PXC on Garage car & skin purchases. */
  cashbackPct: number;
  /** Monthly currency stipend granted when subscribing or renewing. */
  monthlyStipend: Partial<Record<CurrencyId, number>>;
  /** Explicit purchasing rights allowed on this card. */
  rights: readonly PurchaseRight[];
  /** Human-readable restriction note if card is limited. */
  restrictionNote: string;
  perks: readonly string[];
  last4: string;
  holderDefault: string;
  expiry: string;
  finishes: readonly CardFinishOption[];
  defaultFinish: CardFinishId;
  /** Special 3D stage prop accompanying this card when inspected. */
  stageProp: 'none' | 'pedestal' | 'monoliths' | 'sleeve-glow';
}

export const CARDS: readonly CardDef[] = [
  {
    id: 'stealth-core',
    name: 'Core Stealth',
    subtitle: 'Free Standard Debit · Restricted',
    tierLabel: 'FREE · STANDARD',
    orientation: 'landscape',
    monthlyPxc: 0,
    defaultDailyLimitPxc: 120,
    maxDailyLimitPxc: 250,
    swapFeePct: 0.02,
    bonusDailyMatches: 0,
    matchDiscountPct: 0,
    cashbackPct: 0,
    monthlyStipend: {},
    rights: ['matches', 'standard-mints', 'amber-jade', 'skins-common', 'cars-street'],
    restrictionNote: 'Limited to street cars, common wraps, Copper/Silver & Amber/Jade. No supercars or high-tier gems.',
    perks: [
      'Matte obsidian metal finish with glossy wave bands',
      'Includes base 3 free daily login matches',
      'Instant vault top-up up to 250 PXC/day cap',
      '2% fixed swap fee on conversions',
    ],
    last4: '5510',
    holderDefault: 'PILOT · 01',
    expiry: '12/29',
    finishes: [
      { id: 'stealth-matte', label: 'Obsidian Wave', swatch: '#1d1e22', aura: 'rgba(130, 145, 175, 0.28)', auraSecondary: 'rgba(35, 38, 48, 0.35)' },
    ],
    defaultFinish: 'stealth-matte',
    stageProp: 'none',
  },
  {
    id: 'ember-pocket',
    name: 'Ember Pocket',
    subtitle: 'Match-Only Prepaid Sleeve Card',
    tierLabel: 'FREE · MATCH ONLY',
    orientation: 'landscape',
    monthlyPxc: 0,
    defaultDailyLimitPxc: 60,
    maxDailyLimitPxc: 150,
    swapFeePct: 0.015,
    bonusDailyMatches: 0,
    matchDiscountPct: 0.05,
    cashbackPct: 0,
    monthlyStipend: {},
    rights: ['matches', 'amber-jade'],
    restrictionNote: 'Strictly locked to Match Entries & Amber/Jade. Cannot purchase cars, skins, or precious mints.',
    perks: [
      'Luminous ember sleeve dock for disciplined session budgets',
      '5% off paid match entry fees',
      'Ideal lockable card for tournaments & ranked stakes',
      '1-tap instant freeze & per-day allowance slider',
    ],
    last4: '4784',
    holderDefault: 'CIRCUIT PASS',
    expiry: '08/29',
    finishes: [
      { id: 'ember-glass', label: 'Ember Carbon', swatch: '#f97316', aura: 'rgba(255, 118, 32, 0.56)', auraSecondary: 'rgba(255, 188, 66, 0.34)' },
    ],
    defaultFinish: 'ember-glass',
    stageProp: 'sleeve-glow',
  },
  {
    id: 'jade-premier',
    name: 'Jade Premier',
    subtitle: 'Reactive Aurora Glow · Monthly',
    tierLabel: 'PREMIER · SUB',
    orientation: 'landscape',
    monthlyPxc: 8,
    defaultDailyLimitPxc: 350,
    maxDailyLimitPxc: 600,
    swapFeePct: 0.005,
    bonusDailyMatches: 1,
    matchDiscountPct: 0.15,
    cashbackPct: 0.01,
    monthlyStipend: { PXC: 6, AMB: 1 },
    rights: ['matches', 'standard-mints', 'all-mints', 'amber-jade', 'skins-common', 'skins-epic', 'cars-street', 'cars-sport'],
    restrictionNote: 'Unlocks Sport & Raid builds and all Mints. Supercars, Hypercars & Sapphire/Ruby/Opal require Metal or higher.',
    perks: [
      'Dynamic emerald aurora glow deepens as you spend & play',
      '+1 bonus free match daily (4 total)',
      '15% off paid match entry fees · 0.5% swap fee',
      'Monthly drop: 6 PXC + 1 Amber gem (18 PXC value)',
      '1% PXC cashback on eligible Garage purchases',
    ],
    last4: '8656',
    holderDefault: 'PREMIER MEMBER',
    expiry: '05/30',
    finishes: [
      { id: 'jade-aurora', label: 'Jade Aurora', swatch: '#10e88a', aura: 'rgba(16, 232, 138, 0.42)', auraSecondary: 'rgba(20, 184, 166, 0.28)' },
    ],
    defaultFinish: 'jade-aurora',
    stageProp: 'none',
  },
  {
    id: 'spun-metal',
    name: 'Radial Metal',
    subtitle: '3 Spun-Metal Finishes · Monthly',
    tierLabel: 'METAL · SUB',
    orientation: 'landscape',
    monthlyPxc: 18,
    defaultDailyLimitPxc: 800,
    maxDailyLimitPxc: 1500,
    swapFeePct: 0,
    bonusDailyMatches: 2,
    matchDiscountPct: 0.30,
    cashbackPct: 0.025,
    monthlyStipend: { PXC: 10, JDE: 1, SVM: 1 },
    rights: ['matches', 'standard-mints', 'all-mints', 'amber-jade', 'all-gems', 'skins-common', 'skins-epic', 'cars-street', 'cars-sport', 'cars-super'],
    restrictionNote: 'Unlocks Supercars & all Gemstones. Hypercars, Legendary Prism wraps & Founder editions require Aurum/Apex.',
    perks: [
      'Conical radial-brushed steel — switch Silver, Gold or Rose live',
      '0% swap fees across ALL 11 fixed-rate currencies',
      '+2 bonus free matches daily (5 total) · 30% off entries',
      'Monthly drop: 10 PXC + 1 Jade + 1 Silver Mint (44 PXC value)',
      '2.5% PXC cashback on Garage buys',
    ],
    last4: '9042',
    holderDefault: 'METAL ELITE',
    expiry: '11/30',
    finishes: [
      { id: 'metal-silver', label: 'Titanium', swatch: '#c4c9d0', aura: 'rgba(205, 214, 226, 0.34)', auraSecondary: 'rgba(120, 132, 150, 0.22)' },
      { id: 'metal-gold', label: 'Solar Gold', swatch: '#d8be6b', aura: 'rgba(226, 194, 96, 0.42)', auraSecondary: 'rgba(145, 114, 42, 0.25)' },
      { id: 'metal-rose', label: 'Rose Alloy', swatch: '#d19b86', aura: 'rgba(218, 150, 128, 0.42)', auraSecondary: 'rgba(140, 82, 72, 0.25)' },
    ],
    defaultFinish: 'metal-gold',
    stageProp: 'none',
  },
  {
    id: 'aurum-vertical',
    name: 'Aurum Vertical',
    subtitle: 'Twin Portrait Bullion Edition',
    tierLabel: 'AURUM · SUB',
    orientation: 'portrait',
    monthlyPxc: 36,
    defaultDailyLimitPxc: 1800,
    maxDailyLimitPxc: 3000,
    swapFeePct: 0,
    bonusDailyMatches: 4,
    matchDiscountPct: 0.45,
    cashbackPct: 0.04,
    monthlyStipend: { PXC: 20, PTM: 1, AMB: 2 },
    rights: ['matches', 'standard-mints', 'all-mints', 'amber-jade', 'all-gems', 'skins-common', 'skins-epic', 'skins-legendary', 'cars-street', 'cars-sport', 'cars-super', 'cars-hyper'],
    restrictionNote: 'Full Hypercar & Legendary access. Only Founder Vault exclusives require Obsidian Apex.',
    perks: [
      'Portrait 24K brushed-gold & carbon-ember twin card pair on dark stone plinth',
      '0% swap fees · 4% PXC cashback on all Garage buys',
      '+4 bonus free matches daily (7 total) · 45% off entries',
      'Monthly drop: 20 PXC + 1 Platinum Mint + 2 Amber (94 PXC value)',
      'Priority tournament lobby seating & streak shield',
    ],
    last4: '2400',
    holderDefault: 'AURUM RESERVE',
    expiry: '03/31',
    finishes: [
      { id: 'aurum-gold', label: '24K Brushed', swatch: '#d9a42e', aura: 'rgba(235, 178, 52, 0.46)', auraSecondary: 'rgba(180, 110, 18, 0.28)' },
      { id: 'aurum-carbon', label: 'Carbon Ember', swatch: '#202024', aura: 'rgba(249, 115, 22, 0.34)', auraSecondary: 'rgba(70, 72, 82, 0.26)' },
    ],
    defaultFinish: 'aurum-gold',
    stageProp: 'pedestal',
  },
  {
    id: 'obsidian-apex',
    name: 'Obsidian Apex',
    subtitle: 'Unrestricted Founder Monolith',
    tierLabel: 'APEX · FOUNDER',
    orientation: 'landscape',
    monthlyPxc: 68,
    defaultDailyLimitPxc: null,
    maxDailyLimitPxc: 10000,
    swapFeePct: 0,
    bonusDailyMatches: 7,
    matchDiscountPct: 0.65,
    cashbackPct: 0.06,
    monthlyStipend: { GDM: 1, SPH: 1, PXC: 20 },
    rights: ['matches', 'standard-mints', 'all-mints', 'amber-jade', 'all-gems', 'skins-common', 'skins-epic', 'skins-legendary', 'cars-street', 'cars-sport', 'cars-super', 'cars-hyper', 'founder-vault'],
    restrictionNote: 'Unrestricted purchasing rights across every vehicle, skin, mint, gemstone & founder drop.',
    perks: [
      'Mirror-obsidian finish with milled silver core edge & 4-petal star',
      'Unrestricted Founder Vault rights & unlimited daily spend',
      '+7 bonus free matches daily (10 total) · 65% off entries',
      'Monthly drop: 1 Gold Mint + 1 Sapphire + 20 PXC (180 PXC value)',
      '6% PXC cashback + 0% global swap fees',
    ],
    last4: '0001',
    holderDefault: 'APEX FOUNDER',
    expiry: '12/32',
    finishes: [
      { id: 'apex-monolith', label: 'Monolith Obsidian', swatch: '#e5e7eb', aura: 'rgba(232, 236, 244, 0.30)', auraSecondary: 'rgba(92, 98, 114, 0.28)' },
    ],
    defaultFinish: 'apex-monolith',
    stageProp: 'monoliths',
  },
] as const;

export const CARD_MAP: Record<CardId, CardDef> = Object.fromEntries(
  CARDS.map((c) => [c.id, c])
) as Record<CardId, CardDef>;

export function getCardFinish(card: CardDef, finishId: CardFinishId): CardFinishOption {
  return card.finishes.find((f) => f.id === finishId) || card.finishes[0];
}

export function cardHasRight(cardId: CardId, right: PurchaseRight): boolean {
  return CARD_MAP[cardId].rights.includes(right);
}

export function firstCardWithRight(right: PurchaseRight): CardDef {
  return CARDS.find((c) => c.rights.includes(right)) || CARDS[CARDS.length - 1];
}
