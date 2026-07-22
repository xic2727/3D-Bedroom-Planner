/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import {
  Plus,
  Trash2,
  RotateCw,
  RotateCcw,
  Move,
  Home,
  Sliders,
  Sparkles,
  Layers,
  Check,
  AlertTriangle,
  Compass,
  ArrowUp,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  RefreshCw,
  Grid3X3,
  PanelLeftClose,
} from 'lucide-react';
import { FurnitureItem, FurnitureType, FURNITURE_PRESETS, FloorMaterial } from '../types';

interface SidebarProps {
  items: FurnitureItem[];
  selectedItemId: string | null;
  onSelectItem: (id: string | null) => void;
  onAddFurniture: (type: FurnitureType) => void;
  onDeleteFurniture: (id: string) => void;
  onUpdateFurniture: (item: FurnitureItem) => void;
  wallColor: string;
  onWallColorChange: (color: string) => void;
  floorMaterial: FloorMaterial;
  onFloorMaterialChange: (material: FloorMaterial) => void;
  wallDistances: { left: number; right: number; front: number; back: number } | null;
  isOpen?: boolean;
  onToggleSidebar?: () => void;
}

export default function Sidebar({
  items,
  selectedItemId,
  onSelectItem,
  onAddFurniture,
  onDeleteFurniture,
  onUpdateFurniture,
  wallColor,
  onWallColorChange,
  floorMaterial,
  onFloorMaterialChange,
  wallDistances,
  isOpen = true,
  onToggleSidebar,
}: SidebarProps) {
  const selectedItem = items.find((i) => i.id === selectedItemId);

  // Preset Colors for Furniture Customization
  const colorPresets = [
    { name: '经典暖白 (Cream White)', value: '#fcfcf9' },
    { name: '复古深木 (Dark Walnut)', value: '#3d2b1f' },
    { name: '极简哑黑 (Matte Black)', value: '#1c1c1c' },
    { name: '浅色橡木 (Honey Oak)', value: '#d2b48c' },
    { name: '莫兰迪绿 (Sage Green)', value: '#8ea893' },
    { name: '星空黛蓝 (Slate Blue)', value: '#3a506b' },
    { name: '复古皮橘 (Burnt Orange)', value: '#c05c3c' },
    { name: '烟粉玫瑰 (Dusty Rose)', value: '#c8a2c8' },
  ];

  // Preset Room Wall Colors
  const wallColorPresets = [
    { name: '哑光极简白', value: '#ffffff' },
    { name: '高级暖灰', value: '#e2e2e0' },
    { name: '奶酪麦芽香', value: '#f4ece1' },
    { name: '春日复古绿', value: '#d8dfd3' },
    { name: '奶油雾灰', value: '#cfd8d7' },
  ];

  // Icons mapping for furniture list
  const getFurnitureEmoji = (type: FurnitureType) => {
    switch (type) {
      case 'bed':
        return '🛏️';
      case 'nightstand':
        return '🗄️';
      case 'desk':
        return '💻';
      case 'chair':
        return '🪑';
      case 'sofa':
        return '🛋️';
      case 'rug':
        return '🧺';
      case 'plant':
        return '🪴';
      case 'lamp':
        return '💡';
      case 'bookcase':
        return '📚';
      case 'ac_indoor':
        return '❄️';
      case 'student_desk':
        return '✍️';
      case 'student_chair':
        return '💺';
      case 'single_bed':
        return '🛌';
      case 'corner_bookcase':
        return '📐';
      case 'ceiling_fan_light':
        return '🌀';
      case 'children_wood_bed':
      case 'children_wood_bed_135_200':
      case 'children_wood_bed_120_200':
      case 'children_wood_bed_120_180':
        return '🧸';
      case 'corner_bookshelf':
      case 'bookshelf_1':
      case 'bookshelf_2':
      case 'bookshelf_3':
      case 'single_column_cabinet':
      case 'single_column_tall_cabinet':
        return '📚';
    }
  };

  const getFurnitureLabelCh = (type: FurnitureType) => {
    switch (type) {
      case 'bed':
        return '双人大床';
      case 'nightstand':
        return '简约床头柜';
      case 'desk':
        return '书桌 / 电脑桌';
      case 'chair':
        return '人体工学椅';
      case 'sofa':
        return '单人休闲沙发';
      case 'rug':
        return '日式棉麻地毯';
      case 'plant':
        return '龟背竹盆栽';
      case 'lamp':
        return '极简落地灯';
      case 'bookcase':
        return '多层置物书架';
      case 'ac_indoor':
        return '壁挂空调内机';
      case 'student_desk':
        return '青山榉木学习桌';
      case 'student_chair':
        return '智研四脚学习椅';
      case 'single_bed':
        return '实木单人床';
      case 'corner_bookcase':
        return '实木转角书柜';
      case 'ceiling_fan_light':
        return '隐形叶吊扇灯';
      case 'children_wood_bed':
        return '美式儿童实木床 (1.5×2.0m)';
      case 'children_wood_bed_135_200':
        return '美式儿童实木床 (1.35×2.0m)';
      case 'children_wood_bed_120_200':
        return '美式儿童实木床 (1.2×2.0m)';
      case 'children_wood_bed_120_180':
        return '美式儿童实木床 (1.2×1.8m)';
      case 'corner_bookshelf':
        return '儿童墙角直角书架';
      case 'bookshelf_1':
        return '书架1 (123×33×156cm)';
      case 'bookshelf_2':
        return '书架2 (61×33×112cm)';
      case 'bookshelf_3':
        return '书架3 (123×33×121cm)';
      case 'single_column_cabinet':
        return '单列组合矮柜 (42×33×121cm)';
      case 'single_column_tall_cabinet':
        return '单列组合高柜 (42×33×156cm)';
    }
  };

  // Updaters for selected item dimensions and properties
  const handleDimensionChange = (key: 'width' | 'depth' | 'height', val: number) => {
    if (!selectedItem) return;
    onUpdateFurniture({
      ...selectedItem,
      [key]: val,
    });
  };

  const handleRotationChange = (deg: number) => {
    if (!selectedItem) return;
    onUpdateFurniture({
      ...selectedItem,
      rotation: (deg * Math.PI) / 180,
    });
  };

  const handleColorChange = (hex: string) => {
    if (!selectedItem) return;
    onUpdateFurniture({
      ...selectedItem,
      color: hex,
    });
  };

  const handleMaterialChange = (mat: FurnitureItem['materialType']) => {
    if (!selectedItem) return;
    onUpdateFurniture({
      ...selectedItem,
      materialType: mat,
    });
  };

  // Helper to get distance warning message (Ergonomic check)
  const getDistanceWarnings = () => {
    if (!wallDistances) return [];
    const warnings: string[] = [];
    const threshold = 40; // less than 40cm is tight for passage

    if (wallDistances.left > 0 && wallDistances.left < threshold) {
      warnings.push(`左侧距离墙体仅 ${wallDistances.left}cm，通行不便`);
    }
    if (wallDistances.right > 0 && wallDistances.right < threshold) {
      warnings.push(`右侧距离墙体仅 ${wallDistances.right}cm，通行不便`);
    }
    if (wallDistances.front > 0 && wallDistances.front < threshold) {
      warnings.push(`靠近飘窗侧剩余 ${wallDistances.front}cm，建议留出45cm以上`);
    }
    if (wallDistances.back > 0 && wallDistances.back < threshold) {
      warnings.push(`靠近门窗侧剩余 ${wallDistances.back}cm，影响通道活动`);
    }

    return warnings;
  };

  const warnings = getDistanceWarnings();

  return (
    <aside className="w-80 h-full bg-[#111111] flex flex-col overflow-y-auto select-none shrink-0 text-gray-300">
      {/* 1. ROOM INFORMATION HEADER */}
      <div className="p-4 border-b border-[#222] bg-[#111111]">
        <div className="flex items-center justify-between gap-1.5 mb-2">
          <div className="flex items-center gap-1.5 text-indigo-400 font-bold text-xs uppercase tracking-wider">
            <Home className="w-4 h-4 text-indigo-500" />
            <span>硬装规格信息 (Room specs)</span>
          </div>
          {onToggleSidebar && (
            <button
              onClick={onToggleSidebar}
              className="p-1 hover:bg-zinc-800 text-gray-400 hover:text-white rounded-lg transition-all cursor-pointer"
              title="收起侧边栏"
            >
              <PanelLeftClose className="w-4 h-4" />
            </button>
          )}
        </div>
        <div className="grid grid-cols-2 gap-2 text-xs">
          <div className="bg-[#181818] p-2 rounded-lg border border-[#2c2c2e]">
            <div className="text-gray-500 font-semibold mb-0.5 uppercase text-[9px] tracking-wider">房间主体</div>
            <div className="font-mono font-bold text-gray-200">330 × 310 cm</div>
            <div className="text-[10px] text-gray-400 font-medium">净高 280cm (10.23m²)</div>
          </div>
          <div className="bg-[#181818] p-2 rounded-lg border border-[#2c2c2e]">
            <div className="text-gray-500 font-semibold mb-0.5 uppercase text-[9px] tracking-wider">观景飘窗</div>
            <div className="font-mono font-bold text-gray-200">230 × 67 cm</div>
            <div className="text-[10px] text-gray-400 font-medium">中心落地窗 (1.54m²)</div>
          </div>
        </div>
        <div className="mt-2.5 text-[10px] bg-amber-950/25 border border-amber-900/30 text-amber-300 rounded-lg p-2 flex items-start gap-1.5">
          <AlertTriangle className="w-3.5 h-3.5 text-amber-500 shrink-0 mt-0.5" />
          <p className="leading-normal font-medium">
            对侧(南墙)左侧预留 <strong className="font-bold text-amber-200">100cm</strong> 卧室房门(门框左贴墙体、右接衣柜)，右侧内置 <strong className="font-bold text-amber-200">230×60cm</strong> 整体衣柜(顶墙并与门框无缝相连，含圆弧置物架)。
          </p>
        </div>
      </div>

      {/* 2. ADD FURNITURE CATALOG */}
      <div className="p-4 border-b border-[#222] bg-[#111111]">
        <div className="flex items-center gap-1.5 text-indigo-400 font-bold text-xs uppercase tracking-wider mb-3">
          <Plus className="w-4 h-4 text-indigo-500" />
          <span>添加家具 (Add Furniture)</span>
        </div>
        <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1 scrollbar-thin scrollbar-thumb-zinc-800">
          {Object.entries(FURNITURE_PRESETS).map(([type, preset]) => (
            <button
              key={type}
              onClick={() => onAddFurniture(type as FurnitureType)}
              className="w-full flex items-center justify-between p-2.5 rounded-lg border border-[#222] bg-[#181818] hover:border-indigo-500/50 hover:bg-indigo-950/10 text-left transition-all group"
            >
              <div className="flex items-center gap-2.5">
                <span className="text-xl group-hover:scale-110 transition-transform">
                  {getFurnitureEmoji(type as FurnitureType)}
                </span>
                <div>
                  <div className="text-xs font-bold text-gray-200 group-hover:text-white transition-colors">{getFurnitureLabelCh(type as FurnitureType)}</div>
                  <div className="text-[10px] text-gray-500 font-mono">
                    默认: {Math.round(preset.width * 100)}×{Math.round(preset.depth * 100)}×{Math.round(preset.height * 100)} cm
                  </div>
                </div>
              </div>
              <div className="w-6 h-6 rounded-md bg-[#252528] border border-[#333] group-hover:border-indigo-500 group-hover:bg-indigo-600 flex items-center justify-center text-gray-400 group-hover:text-white transition-all">
                <Plus className="w-3.5 h-3.5" />
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* 3. HARDWARE & FINISH CUSTOMIZER */}
      <div className="p-4 border-b border-[#222] bg-[#111111]">
        <div className="flex items-center gap-1.5 text-indigo-400 font-bold text-xs uppercase tracking-wider mb-3">
          <Layers className="w-4 h-4 text-indigo-500" />
          <span>硬装基底定制 (Walls & Floors)</span>
        </div>

        {/* Floor Finish Select */}
        <div className="mb-3">
          <label className="text-[11px] font-bold text-gray-500 uppercase tracking-wide block mb-1.5">地面铺装材质</label>
          <div className="grid grid-cols-2 gap-1.5">
            {[
              { id: 'oak', label: '浅橡木地板' },
              { id: 'walnut', label: '胡桃木地板' },
              { id: 'carpet', label: '米色羊毛地毯' },
              { id: 'concrete', label: '极简微水泥' },
            ].map((f) => (
              <button
                key={f.id}
                onClick={() => onFloorMaterialChange(f.id as FloorMaterial)}
                className={`text-xs p-1.5 rounded-lg border font-semibold transition-all ${
                  floorMaterial === f.id
                    ? 'border-indigo-500 bg-indigo-950/40 text-indigo-400 font-bold'
                    : 'border-[#333] hover:border-zinc-700 text-gray-400 bg-[#181818]'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        {/* Wall Color presets */}
        <div>
          <label className="text-[11px] font-bold text-gray-500 uppercase tracking-wide block mb-1.5">墙壁艺术乳胶漆</label>
          <div className="flex items-center gap-2">
            {wallColorPresets.map((wp) => (
              <button
                key={wp.value}
                onClick={() => onWallColorChange(wp.value)}
                style={{ backgroundColor: wp.value }}
                className={`w-6 h-6 rounded-full border shadow-md transition-all relative ${
                  wallColor === wp.value
                    ? 'scale-110 ring-2 ring-indigo-500/50 border-indigo-500'
                    : 'border-zinc-800 hover:scale-105'
                }`}
                title={wp.name}
              >
                {wallColor === wp.value && (
                  <Check className="w-3.5 h-3.5 text-zinc-900 font-bold absolute inset-0 m-auto" />
                )}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* 4. SELECTION INSPECTOR (Visible only when item selected) */}
      <div className="flex-1 p-4 bg-[#111111]">
        {selectedItem ? (
          <div>
            {/* Header */}
            <div className="flex items-center justify-between border-b border-[#222] pb-2 mb-3">
              <div className="flex items-center gap-1.5 text-indigo-400 font-bold text-xs uppercase tracking-wider">
                <Sliders className="w-4 h-4 text-indigo-500" />
                <span>模型参数调整 (Inspector)</span>
              </div>
              <button
                onClick={() => onDeleteFurniture(selectedItem.id)}
                className="flex items-center gap-1 px-2.5 py-1 rounded-md bg-red-950/40 hover:bg-red-900/60 text-red-400 font-bold text-[10px] border border-red-900/40 transition-all cursor-pointer"
                title="删除此家具"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>移除</span>
              </button>
            </div>

            {/* Title / Identity */}
            <div className="bg-[#181818] p-2.5 rounded-xl border border-[#2c2c2e] mb-4 flex items-center gap-2.5">
              <span className="text-2xl">{getFurnitureEmoji(selectedItem.type)}</span>
              <div>
                <input
                  type="text"
                  value={selectedItem.customName || selectedItem.name}
                  onChange={(e) => onUpdateFurniture({ ...selectedItem, customName: e.target.value })}
                  className="font-bold text-xs text-gray-200 bg-transparent border-b border-dashed border-zinc-700 focus:border-indigo-500 outline-none w-40 px-0.5 text-ellipsis overflow-hidden"
                />
                <div className="text-[10px] text-gray-500 font-mono font-medium mt-0.5">类型 ID: {selectedItem.id.slice(0, 8)}</div>
              </div>
            </div>

            {/* Slider Resizers */}
            <div className="space-y-3.5 mb-4 border-b border-[#222] pb-4">
              {/* Width */}
              <div>
                <div className="flex items-center justify-between text-[11px] font-bold text-gray-500 uppercase mb-1">
                  <span>宽度 (Width)</span>
                  <span className="font-mono text-gray-200 font-semibold">{Math.round(selectedItem.width * 100)} cm</span>
                </div>
                <input
                  type="range"
                  min="30"
                  max="300"
                  value={Math.round(selectedItem.width * 100)}
                  onChange={(e) => handleDimensionChange('width', parseFloat(e.target.value) / 100)}
                  className="w-full accent-indigo-500 h-1.5 bg-[#252528] rounded-lg appearance-none cursor-pointer"
                />
              </div>

              {/* Depth */}
              <div>
                <div className="flex items-center justify-between text-[11px] font-bold text-gray-500 uppercase mb-1">
                  <span>深度 (Depth)</span>
                  <span className="font-mono text-gray-200 font-semibold">{Math.round(selectedItem.depth * 100)} cm</span>
                </div>
                <input
                  type="range"
                  min="30"
                  max="300"
                  value={Math.round(selectedItem.depth * 100)}
                  onChange={(e) => handleDimensionChange('depth', parseFloat(e.target.value) / 100)}
                  className="w-full accent-indigo-500 h-1.5 bg-[#252528] rounded-lg appearance-none cursor-pointer"
                />
              </div>

              {/* Height */}
              <div>
                <div className="flex items-center justify-between text-[11px] font-bold text-gray-500 uppercase mb-1">
                  <span>高度 (Height)</span>
                  <span className="font-mono text-gray-200 font-semibold">{Math.round(selectedItem.height * 100)} cm</span>
                </div>
                <input
                  type="range"
                  min="5"
                  max="280"
                  value={Math.round(selectedItem.height * 100)}
                  onChange={(e) => handleDimensionChange('height', parseFloat(e.target.value) / 100)}
                  className="w-full accent-indigo-500 h-1.5 bg-[#252528] rounded-lg appearance-none cursor-pointer"
                />
              </div>

              {/* Installation Height (Y Position) */}
              <div>
                <div className="flex items-center justify-between text-[11px] font-bold text-gray-500 uppercase mb-1">
                  <span>安装高度 (Elevation/Y)</span>
                  <span className="font-mono text-gray-200 font-semibold">{Math.round(selectedItem.y * 100)} cm</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="250"
                  value={Math.round(selectedItem.y * 100)}
                  onChange={(e) => {
                    onUpdateFurniture({
                      ...selectedItem,
                      y: parseFloat(e.target.value) / 100,
                    });
                  }}
                  className="w-full accent-indigo-500 h-1.5 bg-[#252528] rounded-lg appearance-none cursor-pointer"
                />
              </div>

              {/* Rotation */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-[11px] font-bold text-gray-500 uppercase">
                  <span>旋转与方向微调</span>
                  <span className="font-mono text-gray-200 font-semibold">{Math.round((selectedItem.rotation * 180) / Math.PI)}°</span>
                </div>
                
                {/* 1. Slider */}
                <div className="flex items-center gap-2">
                  <Compass className="w-4 h-4 text-indigo-400 shrink-0" />
                  <input
                    type="range"
                    min="0"
                    max="360"
                    value={Math.round((selectedItem.rotation * 180) / Math.PI) % 360}
                    onChange={(e) => handleRotationChange(parseInt(e.target.value))}
                    className="flex-1 accent-indigo-500 h-1.5 bg-[#252528] rounded-lg appearance-none cursor-pointer"
                  />
                </div>

                {/* 2. Micro adjustment and special actions */}
                <div className="grid grid-cols-4 gap-1">
                  <button
                    onClick={() => {
                      const currentDeg = Math.round((selectedItem.rotation * 180) / Math.PI);
                      handleRotationChange((currentDeg - 15 + 360) % 360);
                    }}
                    className="flex flex-col items-center justify-center py-1.5 bg-[#1c1c1e] hover:bg-zinc-800 rounded-lg border border-[#333] transition-colors text-[9px] text-gray-300 font-medium"
                    title="逆时针微调15°"
                  >
                    <RotateCcw className="w-3.5 h-3.5 mb-0.5 text-gray-400" />
                    <span>-15°</span>
                  </button>

                  <button
                    onClick={() => {
                      const currentDeg = Math.round((selectedItem.rotation * 180) / Math.PI);
                      handleRotationChange((currentDeg + 15) % 360);
                    }}
                    className="flex flex-col items-center justify-center py-1.5 bg-[#1c1c1e] hover:bg-zinc-800 rounded-lg border border-[#333] transition-colors text-[9px] text-gray-300 font-medium"
                    title="顺时针微调15°"
                  >
                    <RotateCw className="w-3.5 h-3.5 mb-0.5 text-gray-400" />
                    <span>+15°</span>
                  </button>

                  <button
                    onClick={() => {
                      const currentDeg = Math.round((selectedItem.rotation * 180) / Math.PI);
                      handleRotationChange((currentDeg + 180) % 360);
                    }}
                    className="flex flex-col items-center justify-center py-1.5 bg-[#1c1c1e] hover:bg-zinc-800 rounded-lg border border-[#333] transition-colors text-[9px] text-gray-300 font-medium"
                    title="180° 翻转"
                  >
                    <RefreshCw className="w-3.5 h-3.5 mb-0.5 text-indigo-400" />
                    <span>翻转180°</span>
                  </button>

                  <button
                    onClick={() => {
                      const currentDeg = Math.round((selectedItem.rotation * 180) / Math.PI);
                      // Snap to nearest 90 degree step
                      const snapped = Math.round(currentDeg / 90) * 90;
                      handleRotationChange(snapped % 360);
                    }}
                    className="flex flex-col items-center justify-center py-1.5 bg-[#1c1c1e] hover:bg-zinc-800 rounded-lg border border-[#333] transition-colors text-[9px] text-gray-300 font-medium"
                    title="对齐到最近直角"
                  >
                    <Grid3X3 className="w-3.5 h-3.5 mb-0.5 text-emerald-400" />
                    <span>对齐直角</span>
                  </button>
                </div>

                {/* 3. Cardinal Direction Quick Alignment */}
                <div className="pt-1.5">
                  <div className="text-[10px] font-bold text-gray-500 uppercase mb-1">
                    快速对齐房间朝向 (Align to Wall)
                  </div>
                  <div className="grid grid-cols-4 gap-1.5">
                    {[
                      { label: '朝南/前', deg: 0, icon: ArrowDown },
                      { label: '朝东/右', deg: 90, icon: ArrowRight },
                      { label: '朝北/后', deg: 180, icon: ArrowUp },
                      { label: '朝西/左', deg: 270, icon: ArrowLeft },
                    ].map((dir) => {
                      const Icon = dir.icon;
                      const isSelected = Math.round((selectedItem.rotation * 180) / Math.PI) % 360 === dir.deg;
                      return (
                        <button
                          key={dir.label}
                          onClick={() => handleRotationChange(dir.deg)}
                          className={`flex flex-col items-center gap-1 py-1.5 px-1 rounded-lg border text-[10px] font-medium transition-all ${
                            isSelected
                              ? 'border-indigo-500 bg-indigo-950/40 text-indigo-400 font-bold shadow-sm shadow-indigo-500/20'
                              : 'border-[#333] bg-[#181818] text-gray-400 hover:border-zinc-700 hover:text-gray-200'
                          }`}
                        >
                          <Icon className="w-3.5 h-3.5" />
                          <span className="scale-90">{dir.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>

            {/* Material & Color Presets */}
            <div className="mb-4">
              <label className="text-[11px] font-bold text-gray-500 uppercase tracking-wide block mb-1.5">家具材质色板</label>
              <div className="grid grid-cols-4 gap-2">
                {colorPresets.map((preset) => (
                  <button
                    key={preset.value}
                    onClick={() => handleColorChange(preset.value)}
                    style={{ backgroundColor: preset.value }}
                    className={`w-8 h-8 rounded-xl border shadow-md relative transition-all ${
                      selectedItem.color.toLowerCase() === preset.value.toLowerCase()
                        ? 'scale-110 ring-2 ring-indigo-500/50 border-indigo-500'
                        : 'border-[#222] hover:scale-105'
                    }`}
                    title={preset.name}
                  >
                    {selectedItem.color.toLowerCase() === preset.value.toLowerCase() && (
                      <Check className="w-4 h-4 text-indigo-500 absolute inset-0 m-auto font-bold" />
                    )}
                  </button>
                ))}
              </div>
            </div>

            {/* Ergonomic Layout Warnings */}
            {wallDistances && (
              <div className="border-t border-[#222] pt-3">
                <div className="text-[10px] font-bold text-gray-500 uppercase tracking-wide mb-1.5 flex items-center gap-1">
                  <Sparkles className="w-3.5 h-3.5 text-indigo-400" />
                  <span>实时人体工学通道检测</span>
                </div>
                {warnings.length > 0 ? (
                  <div className="space-y-1.5">
                    {warnings.map((w, idx) => (
                      <div
                        key={idx}
                        className="flex items-start gap-1.5 p-1.5 rounded-lg bg-red-950/40 text-red-300 text-[10px] border border-red-900/40 leading-tight font-medium animate-pulse-slow"
                      >
                        <AlertTriangle className="w-3.5 h-3.5 text-red-500 shrink-0" />
                        <span>{w}</span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="p-2 rounded-lg bg-emerald-950/40 text-emerald-300 text-[10px] border border-emerald-900/40 leading-tight font-medium flex items-center gap-1.5">
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                    <span>摆放布局良好，四周通道空间充裕！</span>
                  </div>
                )}
              </div>
            )}
          </div>
        ) : (
          <div className="h-full flex flex-col items-center justify-center text-center p-4">
            <Move className="w-8 h-8 text-zinc-700 mb-2 animate-bounce-slow" />
            <div className="text-xs font-bold text-gray-500 uppercase tracking-wider">未选中任何家具</div>
            <p className="text-[10px] text-gray-500 mt-1.5 leading-relaxed">
              点击场景中的家具模型进行选中，即可调节尺寸、颜色，并查看其对边缘墙体的实时距离测量数据。
            </p>
          </div>
        )}
      </div>
    </aside>
  );
}
