/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type FurnitureType =
  | 'bed'
  | 'nightstand'
  | 'desk'
  | 'chair'
  | 'sofa'
  | 'rug'
  | 'plant'
  | 'lamp'
  | 'bookcase'
  | 'ac_indoor'
  | 'student_desk'
  | 'student_chair'
  | 'single_bed'
  | 'corner_bookcase'
  | 'ceiling_fan_light'
  | 'children_wood_bed'
  | 'children_wood_bed_135_200'
  | 'children_wood_bed_120_200'
  | 'children_wood_bed_120_180'
  | 'corner_bookshelf'
  | 'bookshelf_1'
  | 'bookshelf_2'
  | 'bookshelf_3'
  | 'single_column_cabinet'
  | 'single_column_tall_cabinet'
  | 'bed_150_200'
  | 'princess_kids_bed_135'
  | 'princess_kids_bed_150'
  | 'children_wide_storage_cabinet'
  | 'children_narrow_storage_cabinet';

export interface FurnitureItem {
  id: string;
  type: FurnitureType;
  name: string;
  x: number; // in meters (relative to room center at 0,0)
  z: number; // in meters (relative to room center at 0,0)
  y: number; // in meters (height from floor, default 0)
  width: number; // in meters
  depth: number; // in meters
  height: number; // in meters
  rotation: number; // in radians around Y-axis (0 to 2*PI)
  color: string; // hex color for customization
  materialType: 'wood' | 'fabric' | 'metal' | 'plastic' | 'glass' | 'leather';
  customName?: string;
}

export interface RoomConfig {
  length: number; // X-axis, default 3.3
  width: number;  // Z-axis, default 3.1
  height: number; // Y-axis, default 2.8
  bayWindow: {
    length: number; // X-dimension, default 2.3
    width: number;  // Z-dimension outward, default 0.67
    height: number; // default 2.8 (floor to ceiling)
  };
  wardrobe: {
    length: number; // X-dimension, default 2.3
    depth: number;  // Z-dimension inward, default 0.60
    height: number; // default 2.8 (built-in full height)
  };
  door: {
    length: number; // X-dimension, default 0.8
    height: number; // default 2.1
  };
}

export type ViewMode = '3d' | '2d' | 'ortho';
export type LightingPreset = 'morning' | 'midday' | 'evening' | 'night';
export type FloorMaterial = 'oak' | 'walnut' | 'concrete' | 'carpet';

export interface SavedLayout {
  id: string;
  name: string;
  createdAt: number;
  items: FurnitureItem[];
  wallColor: string;
  floorMaterial: FloorMaterial;
  lightingPreset: LightingPreset;
}

export interface SceneState {
  items: FurnitureItem[];
  selectedItemId: string | null;
  viewMode: ViewMode;
  lightingPreset: LightingPreset;
  wallColor: string;
  floorColor: string;
  floorMaterial: FloorMaterial;
  showGrid: boolean;
  showDimensions: boolean;
  snapToGrid: boolean;
}

export const FURNITURE_PRESETS: Record<
  FurnitureType,
  {
    name: string;
    width: number; // meters
    depth: number; // meters
    height: number; // meters
    color: string;
    materialType: FurnitureItem['materialType'];
  }
> = {
  bed: {
    name: '双人床 (Double Bed)',
    width: 1.5,
    depth: 2.0,
    height: 0.85,
    color: '#e5e1d8',
    materialType: 'fabric',
  },
  nightstand: {
    name: '床头柜 (Nightstand)',
    width: 0.5,
    depth: 0.45,
    height: 0.45,
    color: '#3d2b1f',
    materialType: 'wood',
  },
  desk: {
    name: '书桌 (Desk)',
    width: 1.2,
    depth: 0.6,
    height: 0.75,
    color: '#4a3b32',
    materialType: 'wood',
  },
  chair: {
    name: '椅子 (Chair)',
    width: 0.45,
    depth: 0.45,
    height: 0.8,
    color: '#2a2a2a',
    materialType: 'metal',
  },
  sofa: {
    name: '休闲单人沙发 (Armchair)',
    width: 0.8,
    depth: 0.8,
    height: 0.75,
    color: '#5b828a',
    materialType: 'fabric',
  },
  rug: {
    name: '地毯 (Rug)',
    width: 2.0,
    depth: 1.6,
    height: 0.01,
    color: '#ded7c3',
    materialType: 'fabric',
  },
  plant: {
    name: '绿植盆栽 (Potted Plant)',
    width: 0.4,
    depth: 0.4,
    height: 1.2,
    color: '#2d5a27',
    materialType: 'plastic',
  },
  lamp: {
    name: '落地灯 (Floor Lamp)',
    width: 0.35,
    depth: 0.35,
    height: 1.6,
    color: '#ffd700',
    materialType: 'metal',
  },
  bookcase: {
    name: '书架 (Bookcase)',
    width: 0.8,
    depth: 0.3,
    height: 1.8,
    color: '#5c4033',
    materialType: 'wood',
  },
  ac_indoor: {
    name: '空调内机 (Air Conditioner)',
    width: 0.9,
    depth: 0.22,
    height: 0.3,
    color: '#f8f9fa',
    materialType: 'plastic',
  },
  student_desk: {
    name: '青山榉木学习桌 (Study Desk)',
    width: 1.16,
    depth: 0.64,
    height: 1.30,
    color: '#e3be96',
    materialType: 'wood',
  },
  student_chair: {
    name: '智研学习椅 (Study Chair)',
    width: 0.50,
    depth: 0.50,
    height: 0.86,
    color: '#db8b57',
    materialType: 'plastic',
  },
  single_bed: {
    name: '实木单人床 (Single Bed)',
    width: 1.20,
    depth: 2.00,
    height: 0.80,
    color: '#d5c7b3',
    materialType: 'wood',
  },
  corner_bookcase: {
    name: '实木转角书柜 (Corner Bookcase)',
    width: 0.60,
    depth: 0.60,
    height: 1.80,
    color: '#dfb185',
    materialType: 'wood',
  },
  ceiling_fan_light: {
    name: '极简隐形叶吊扇灯 (Ceiling Fan Light)',
    width: 0.80,
    depth: 0.80,
    height: 0.38,
    color: '#f4f4f4',
    materialType: 'plastic',
  },
  children_wood_bed: {
    name: '美式儿童实木床 (1.5m×2.0m)',
    width: 1.58,
    depth: 2.10,
    height: 1.00,
    color: '#c4a482', // warm walnut/oak wood frame
    materialType: 'wood',
  },
  children_wood_bed_135_200: {
    name: '美式儿童实木床 (1.35m×2.0m)',
    width: 1.43,
    depth: 2.10,
    height: 1.00,
    color: '#c4a482',
    materialType: 'wood',
  },
  children_wood_bed_120_200: {
    name: '美式儿童实木床 (1.2m×2.0m)',
    width: 1.28,
    depth: 2.10,
    height: 1.00,
    color: '#c4a482',
    materialType: 'wood',
  },
  children_wood_bed_120_180: {
    name: '美式儿童实木床 (1.2m×1.8m)',
    width: 1.28,
    depth: 1.90,
    height: 1.00,
    color: '#c4a482',
    materialType: 'wood',
  },
  corner_bookshelf: {
    name: '儿童墙角直角书架 (Corner Bookshelf)',
    width: 0.58,
    depth: 0.58,
    height: 1.90,
    color: '#dfb185', // warm wood color matching the image
    materialType: 'wood',
  },
  bookshelf_1: {
    name: '书架1 (1.23m×0.33m×1.56m)',
    width: 1.23,
    depth: 0.33,
    height: 1.56,
    color: '#dfb185', // warm natural solid wood finish matching the photo
    materialType: 'wood',
  },
  bookshelf_2: {
    name: '书架2 (0.61m×0.33m×1.12m)',
    width: 0.61,
    depth: 0.33,
    height: 1.12,
    color: '#dfb185', // warm natural solid wood finish matching the photo
    materialType: 'wood',
  },
  bookshelf_3: {
    name: '书架3 (1.23m×0.33m×1.21m)',
    width: 1.23,
    depth: 0.33,
    height: 1.21,
    color: '#dfb185', // warm natural solid wood finish matching the photo
    materialType: 'wood',
  },
  single_column_cabinet: {
    name: '单列组合矮柜 (0.42m×0.33m×1.21m)',
    width: 0.42,
    depth: 0.33,
    height: 1.21,
    color: '#dfb185', // warm natural solid wood finish matching the photo
    materialType: 'wood',
  },
  single_column_tall_cabinet: {
    name: '单列组合高柜 (0.42m×0.33m×1.56m)',
    width: 0.42,
    depth: 0.33,
    height: 1.56,
    color: '#dfb185', // warm natural solid wood finish matching the photo
    materialType: 'wood',
  },
  bed_150_200: {
    name: '双人床 (1.5m×2.0m)',
    width: 1.50,
    depth: 2.00,
    height: 0.85,
    color: '#e5e1d8',
    materialType: 'fabric',
  },
  princess_kids_bed_135: {
    name: '糖果公主儿童实木床 (1.35m床 1.44×2.12×1.43m)',
    width: 1.44,
    depth: 2.12,
    height: 1.43,
    color: '#dfb185',
    materialType: 'wood',
  },
  princess_kids_bed_150: {
    name: '糖果公主儿童实木床 (1.5m床 1.59×2.12×1.46m)',
    width: 1.59,
    depth: 2.12,
    height: 1.46,
    color: '#dfb185',
    materialType: 'wood',
  },
  children_wide_storage_cabinet: {
    name: '儿童宽置物柜 (0.75m×0.32m×1.04m)',
    width: 0.75,
    depth: 0.32,
    height: 1.04,
    color: '#dfb185', // European Beech wood natural finish matching photo
    materialType: 'wood',
  },
  children_narrow_storage_cabinet: {
    name: '儿童窄置物柜 (0.385m×0.32m×1.04m)',
    width: 0.385,
    depth: 0.32,
    height: 1.04,
    color: '#dfb185', // European Beech wood natural finish matching photo
    materialType: 'wood',
  },
};
