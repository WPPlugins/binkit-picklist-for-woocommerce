import type { BinCoordinates, BinFieldMapping, BinFieldPreset } from './picklist-types';

export const BIN_FIELD_PRESETS: Record<BinFieldPreset, BinFieldMapping> = {
  binkit_4part: {
    preset: 'binkit_4part',
    zoneKey: '_binkit_bin_zone',
    aisleKey: '_binkit_bin_aisle',
    rackKey: '_binkit_bin_rack',
    shelfKey: '_binkit_bin_shelf',
    singleFieldKey: '_warehouse_bin'
  },
  pickscan_4part: {
    preset: 'pickscan_4part',
    zoneKey: '_pickscan_zone',
    aisleKey: '_pickscan_aisle',
    rackKey: '_pickscan_rack',
    shelfKey: '_pickscan_shelf',
    singleFieldKey: '_pickscan_bin'
  },
  single_warehouse_bin: {
    preset: 'single_warehouse_bin',
    zoneKey: '',
    aisleKey: '',
    rackKey: '',
    shelfKey: '',
    singleFieldKey: '_warehouse_bin'
  },
  custom: {
    preset: 'custom',
    zoneKey: '_binkit_bin_zone',
    aisleKey: '_binkit_bin_aisle',
    rackKey: '_binkit_bin_rack',
    shelfKey: '_binkit_bin_shelf',
    singleFieldKey: '_bin_location'
  }
};

function cleanToken(val?: string | null): string {
  if (!val) return '';
  const trimmed = val.trim();
  if (
    trimmed === '--' ||
    trimmed === '-' ||
    trimmed.toLowerCase() === 'none' ||
    trimmed.toLowerCase() === 'n/a'
  ) {
    return '';
  }
  return trimmed;
}

export function normalizeBinCoordinates(
  bin?: Partial<BinCoordinates> | null,
  raw?: string | null
): BinCoordinates | null {
  const zone = cleanToken(bin?.zone);
  const aisle = cleanToken(bin?.aisle);
  const rack = cleanToken(bin?.rack);
  const shelf = cleanToken(bin?.shelf);

  if (zone || aisle || rack || shelf) {
    return { zone, aisle, rack, shelf };
  }

  const cleanedRaw = cleanToken(raw);
  if (!cleanedRaw) {
    return null;
  }

  const parts = cleanedRaw
    .split(/[-|/>:\s]+/)
    .map((p) => cleanToken(p))
    .filter(Boolean);

  if (parts.length === 0) {
    return null;
  }

  return {
    zone: parts[0] ?? '',
    aisle: parts[1] ?? '',
    rack: parts[2] ?? '',
    shelf: parts[3] ?? ''
  };
}

export function getBinSegments(bin: BinCoordinates | null): string[] {
  if (!bin) return [];
  return [bin.zone, bin.aisle, bin.rack, bin.shelf].filter(Boolean);
}

export function formatBinRailLabel(bin: BinCoordinates | null): string {
  const segs = getBinSegments(bin);
  return segs.length > 0 ? segs.join(' · ') : 'UNASSIGNED';
}

export function formatBinCsvLabel(bin: BinCoordinates | null): string {
  const segs = getBinSegments(bin);
  return segs.length > 0 ? segs.join('-') : 'UNASSIGNED';
}

const naturalCollator = new Intl.Collator('en', { numeric: true, sensitivity: 'base' });

export function compareStringsNatural(a: string, b: string): number {
  return naturalCollator.compare(a, b);
}
