/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useCallback } from 'react';
import Toolbar from './components/Toolbar';
import Sidebar from './components/Sidebar';
import Canvas3D from './components/Canvas3D';
import { FurnitureItem, FurnitureType, FURNITURE_PRESETS, FloorMaterial, ViewMode, LightingPreset, SavedLayout } from './types';
import { drawFloorPlanToCanvas } from './utils/floorPlanExporter';
import { Info, HelpCircle, X, Compass, PanelLeftOpen } from 'lucide-react';

const LOCAL_STORAGE_KEY = 'bedroom_planner_layout';
const LOCAL_STORAGE_KEY_LAYOUTS_LIST = 'bedroom_planner_saved_layouts_list';
const LOCAL_STORAGE_KEY_CURRENT_LAYOUT_ID = 'bedroom_planner_current_layout_id';

// Pre-configured cozy default bedroom layout
const DEFAULT_FURNITURE: FurnitureItem[] = [
  {
    id: 'bed-default',
    type: 'bed',
    name: '双人主卧大床',
    x: -0.65, // Headboard placed against left wall (X = -1.65)
    z: 0.1,   // Centered vertically
    y: 0,
    width: 1.5,
    depth: 2.0,
    height: 0.85,
    rotation: Math.PI / 2, // Rotate 90 deg so pillow faces left wall
    color: '#fcfcf9',
    materialType: 'fabric',
  },
  {
    id: 'nightstand-default',
    type: 'nightstand',
    name: '简约原木床头柜',
    x: -1.35, // Tucked in top-left corner
    z: -1.15,
    y: 0,
    width: 0.5,
    depth: 0.45,
    height: 0.45,
    rotation: 0,
    color: '#3d2b1f',
    materialType: 'wood',
  },
  {
    id: 'desk-default',
    type: 'desk',
    name: '临窗阅读办公桌',
    x: 0.95, // Near the bright bay window area
    z: -0.95,
    y: 0,
    width: 1.2,
    depth: 0.6,
    height: 0.75,
    rotation: Math.PI, // Facing into the room
    color: '#d2b48c',
    materialType: 'wood',
  },
  {
    id: 'chair-default',
    type: 'chair',
    name: '人体工学电脑椅',
    x: 0.95,
    z: -0.35, // In front of desk
    y: 0,
    width: 0.45,
    depth: 0.45,
    height: 0.8,
    rotation: 0, // Facing the desk
    color: '#1c1c1c',
    materialType: 'metal',
  },
  {
    id: 'plant-default',
    type: 'plant',
    name: '角落观叶盆栽',
    x: -1.35, // bottom-left corner
    z: 1.25,
    y: 0,
    width: 0.4,
    depth: 0.4,
    height: 1.1,
    rotation: 0,
    color: '#8ea893',
    materialType: 'plastic',
  },
  {
    id: 'lamp-default',
    type: 'lamp',
    name: '温馨氛围落地灯',
    x: 1.4, // Right wall corner
    z: 0.8,
    y: 0,
    width: 0.35,
    depth: 0.35,
    height: 1.6,
    rotation: 0,
    color: '#ffd700',
    materialType: 'metal',
  },
];

export default function App() {
  // Core scene state
  const [items, setItems] = useState<FurnitureItem[]>([]);
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<ViewMode>('3d');
  const [lightingPreset, setLightingPreset] = useState<LightingPreset>('morning');
  const [wallColor, setWallColor] = useState<string>('#ffffff');
  const [floorMaterial, setFloorMaterial] = useState<FloorMaterial>('oak');

  // Helper toggles
  const [showGrid, setShowGrid] = useState<boolean>(true);
  const [showDimensions, setShowDimensions] = useState<boolean>(true);
  const [snapToGrid, setSnapToGrid] = useState<boolean>(true);

  // Layout measurements and user guide popup
  const [wallDistances, setWallDistances] = useState<{ left: number; right: number; front: number; back: number } | null>(null);
  const [showGuide, setShowGuide] = useState<boolean>(true);
  const [isSidebarOpen, setIsSidebarOpen] = useState<boolean>(true);

  // Layout Save/Switch states
  const [savedLayouts, setSavedLayouts] = useState<SavedLayout[]>([]);
  const [currentLayoutId, setCurrentLayoutId] = useState<string | null>(null);

  // Initialize state from local storage or set defaults
  useEffect(() => {
    try {
      const cachedList = localStorage.getItem(LOCAL_STORAGE_KEY_LAYOUTS_LIST);
      if (cachedList) {
        setSavedLayouts(JSON.parse(cachedList));
      }
      
      const cachedCurrentId = localStorage.getItem(LOCAL_STORAGE_KEY_CURRENT_LAYOUT_ID);
      if (cachedCurrentId) {
        setCurrentLayoutId(cachedCurrentId);
      }
    } catch (e) {
      console.warn('Failed to load saved layouts list:', e);
    }

    try {
      const cached = localStorage.getItem(LOCAL_STORAGE_KEY);
      if (cached) {
        const parsed = JSON.parse(cached);
        if (Array.isArray(parsed.items) && parsed.items.length > 0) {
          setItems(parsed.items);
          setWallColor(parsed.wallColor || '#ffffff');
          setFloorMaterial(parsed.floorMaterial || 'oak');
          setLightingPreset(parsed.lightingPreset || 'morning');
          return;
        }
      }
    } catch (e) {
      console.warn('Failed to load layout from local storage:', e);
    }
    // Fallback to default
    setItems(DEFAULT_FURNITURE);
  }, []);

  // Sync state changes to local storage
  useEffect(() => {
    if (items.length === 0) return;
    const stateToSave = {
      items,
      wallColor,
      floorMaterial,
      lightingPreset,
    };
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(stateToSave));
  }, [items, wallColor, floorMaterial, lightingPreset]);

  // Sync saved layouts to local storage
  useEffect(() => {
    localStorage.setItem(LOCAL_STORAGE_KEY_LAYOUTS_LIST, JSON.stringify(savedLayouts));
  }, [savedLayouts]);

  // Sync current layout id to local storage
  useEffect(() => {
    if (currentLayoutId) {
      localStorage.setItem(LOCAL_STORAGE_KEY_CURRENT_LAYOUT_ID, currentLayoutId);
    } else {
      localStorage.removeItem(LOCAL_STORAGE_KEY_CURRENT_LAYOUT_ID);
    }
  }, [currentLayoutId]);

  // Layout Management Actions
  const handleSaveLayout = useCallback((name: string) => {
    const newLayout: SavedLayout = {
      id: `layout-${Date.now()}`,
      name,
      createdAt: Date.now(),
      items,
      wallColor,
      floorMaterial,
      lightingPreset,
    };
    
    setSavedLayouts((prev) => {
      // Filter out duplicate names to overwrite if user inputs the same name
      const filtered = prev.filter((l) => l.name !== name);
      return [...filtered, newLayout];
    });
    
    setCurrentLayoutId(newLayout.id);
  }, [items, wallColor, floorMaterial, lightingPreset]);

  const handleLoadLayout = useCallback((id: string) => {
    const layout = savedLayouts.find((l) => l.id === id);
    if (layout) {
      setItems(layout.items);
      setWallColor(layout.wallColor);
      setFloorMaterial(layout.floorMaterial);
      setLightingPreset(layout.lightingPreset);
      setCurrentLayoutId(id);
      setSelectedItemId(null);
      setWallDistances(null);
    }
  }, [savedLayouts]);

  const handleDeleteLayout = useCallback((id: string) => {
    setSavedLayouts((prev) => prev.filter((l) => l.id !== id));
    if (currentLayoutId === id) {
      setCurrentLayoutId(null);
    }
  }, [currentLayoutId]);

  const handleCreateNewLayout = useCallback(() => {
    setItems([]);
    setWallColor('#ffffff');
    setFloorMaterial('oak');
    setLightingPreset('morning');
    setCurrentLayoutId(null);
    setSelectedItemId(null);
    setWallDistances(null);
  }, []);

  // Dynamic furniture insertion
  const handleAddFurniture = useCallback(
    (type: FurnitureType) => {
      const preset = FURNITURE_PRESETS[type];
      const newId = `${type}-${Date.now()}`;

      // Place item near room center with tiny randomized drift to prevent overlap piling
      const driftX = (Math.random() - 0.5) * 0.4;
      const driftZ = (Math.random() - 0.5) * 0.4;

      const newItem: FurnitureItem = {
        id: newId,
        type,
        name: preset.name.split(' (')[0], // Use clean Chinese name
        x: driftX,
        z: driftZ,
        y: type === 'ceiling_fan_light' ? 2.8 - preset.height : (type === 'ac_indoor' ? 2.2 : 0),
        width: preset.width,
        depth: preset.depth,
        height: preset.height,
        rotation: 0,
        color: preset.color,
        materialType: preset.materialType,
      };

      setItems((prev) => [...prev, newItem]);
      setSelectedItemId(newId); // Focus newly created item immediately
    },
    []
  );

  const handleDeleteFurniture = useCallback((id: string) => {
    setItems((prev) => prev.filter((item) => item.id !== id));
    setSelectedItemId(null);
    setWallDistances(null);
  }, []);

  const handleUpdateFurniture = useCallback((updatedItem: FurnitureItem) => {
    setItems((prev) => prev.map((item) => (item.id === updatedItem.id ? updatedItem : item)));
  }, []);

  const handleUpdateItemPosition = useCallback((id: string, x: number, z: number) => {
    setItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, x, z } : item))
    );
  }, []);

  const handleReset = useCallback(() => {
    if (window.confirm('您确定要重置当前卧室场景吗？所有自定义家具摆放都会恢复到默认布局。')) {
      setItems(DEFAULT_FURNITURE);
      setWallColor('#ffffff');
      setFloorMaterial('oak');
      setLightingPreset('morning');
      setSelectedItemId(null);
      setWallDistances(null);
      localStorage.removeItem(LOCAL_STORAGE_KEY);
    }
  }, []);

  // High Resolution 2D Floor Plan Drawing Exporter
  const handleExportFloorPlan = useCallback(
    (theme: 'blueprint' | 'monochrome') => {
      const canvas = drawFloorPlanToCanvas(items, {
        theme,
        showLabels: true,
        showDimensions: true,
        title: '卧室空间改造 - 二维规划平面图',
      });

      // Launch file download in browser
      const dataUrl = canvas.toDataURL('image/png');
      const link = document.createElement('a');
      link.download = `卧室装修规划平面图_${theme === 'blueprint' ? '极简蓝图' : '工学CAD'}.png`;
      link.href = dataUrl;
      link.click();
    },
    [items]
  );

  return (
    <div className="w-screen h-screen flex flex-col bg-[#0A0A0A] overflow-hidden font-sans text-gray-200">
      {/* TOP HEADER / ACTION BAR */}
      <Toolbar
        viewMode={viewMode}
        onViewModeChange={setViewMode}
        lightingPreset={lightingPreset}
        onLightingPresetChange={setLightingPreset}
        showGrid={showGrid}
        onToggleGrid={() => setShowGrid(!showGrid)}
        showDimensions={showDimensions}
        onToggleDimensions={() => setShowDimensions(!showDimensions)}
        snapToGrid={snapToGrid}
        onToggleSnap={() => setSnapToGrid(!snapToGrid)}
        onReset={handleReset}
        onExport={handleExportFloorPlan}
        savedLayouts={savedLayouts}
        currentLayoutId={currentLayoutId}
        onSaveLayout={handleSaveLayout}
        onLoadLayout={handleLoadLayout}
        onDeleteLayout={handleDeleteLayout}
        onCreateNewLayout={handleCreateNewLayout}
      />

      {/* WORKSPACE AREA: SIDEBAR + VIEWPORT */}
      <div className="flex-1 flex overflow-hidden min-h-0 relative">
        {/* Left Control Column Wrapper with smooth slide transition */}
        <div
          className={`h-full flex-shrink-0 transition-all duration-300 ease-in-out overflow-hidden flex ${
            isSidebarOpen ? 'w-80 border-r border-[#222]' : 'w-0'
          }`}
        >
          <Sidebar
            items={items}
            selectedItemId={selectedItemId}
            onSelectItem={setSelectedItemId}
            onAddFurniture={handleAddFurniture}
            onDeleteFurniture={handleDeleteFurniture}
            onUpdateFurniture={handleUpdateFurniture}
            wallColor={wallColor}
            onWallColorChange={setWallColor}
            floorMaterial={floorMaterial}
            onFloorMaterialChange={setFloorMaterial}
            wallDistances={wallDistances}
            isOpen={isSidebarOpen}
            onToggleSidebar={() => setIsSidebarOpen(false)}
          />
        </div>

        {/* Central 3D Canvas viewport */}
        <main className="flex-1 relative p-4 flex flex-col min-w-0 bg-[#050505]">
          {/* Restore sidebar trigger when collapsed */}
          {!isSidebarOpen && (
            <button
              onClick={() => setIsSidebarOpen(true)}
              className="absolute left-6 top-6 z-40 w-10 h-10 rounded-xl bg-[#111111] hover:bg-zinc-800 border border-[#333] shadow-2xl flex items-center justify-center text-indigo-400 hover:text-white transition-all hover:scale-105 cursor-pointer animate-fade-in"
              title="展开侧边栏"
            >
              <PanelLeftOpen className="w-5 h-5" />
            </button>
          )}

          {/* Main Three.js Container */}
          <div className="flex-1 min-h-0 relative bg-[#0A0A0A] rounded-2xl overflow-hidden shadow-2xl border border-[#222] flex">
            <Canvas3D
              items={items}
              selectedItemId={selectedItemId}
              onSelectItem={setSelectedItemId}
              onUpdateItemPosition={handleUpdateItemPosition}
              viewMode={viewMode}
              lightingPreset={lightingPreset}
              wallColor={wallColor}
              floorMaterial={floorMaterial}
              showGrid={showGrid}
              showDimensions={showDimensions}
              snapToGrid={snapToGrid}
              onUpdateWallDistances={setWallDistances}
            />
          </div>
        </main>
      </div>

      {/* INTERACTIVE COMPREHENSIVE ONBOARDING GUIDE POPUP */}
      {showGuide && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-[#121212] rounded-2xl max-w-lg w-full overflow-hidden shadow-2xl border border-[#333] transform transition-all animate-fade-in text-gray-200">
            {/* Header */}
            <div className="bg-[#181818] p-5 text-white flex justify-between items-center border-b border-[#222]">
              <div className="flex items-center gap-2">
                <Compass className="w-5 h-5 text-indigo-400 animate-spin-slow" />
                <h2 className="text-base font-bold tracking-tight">欢迎进入 卧室 3D 智能规划空间</h2>
              </div>
              <button
                onClick={() => setShowGuide(false)}
                className="text-gray-400 hover:text-white p-1 hover:bg-[#252528] rounded-lg transition-all cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Content body */}
            <div className="p-6 space-y-4 text-sm text-gray-300 leading-relaxed font-medium">
              <p>
                这是一个专为您的卧室量身定制的 <strong className="text-white">3D 场景可视化规划编辑器</strong>。我们已将您提供的卧室硬装尺寸细节完整录入：
              </p>
              
              <ul className="space-y-2 border-l-2 border-indigo-500/40 pl-4 py-1 text-xs text-gray-400">
                <li>
                  📏 <strong className="text-gray-200">卧室净空间:</strong> 330cm(长) × 310cm(宽) × 280cm(高)
                </li>
                <li>
                  🪟 <strong className="text-gray-200">景观大飘窗:</strong> 长 230cm, 宽 67cm, 配有全幅落地玻璃窗
                </li>
                <li>
                  🚪 <strong className="text-gray-200">反侧固件:</strong> 230cm 靠墙整体大衣柜，以及 80cm 门套
                </li>
              </ul>

              <h3 className="font-bold text-white border-t border-[#222] pt-3">💡 核心交互说明:</h3>
              <div className="space-y-2.5 text-xs text-gray-400">
                <div className="flex items-start gap-2">
                  <span className="w-5 h-5 rounded bg-indigo-950/50 text-indigo-400 font-bold flex items-center justify-center shrink-0">1</span>
                  <p>
                    <strong className="text-gray-200">拖拽与摆放:</strong> 在左侧目录添加家具。直接在3D场景中<strong className="text-indigo-400">按住鼠标拖拽</strong>来搬移它们。
                  </p>
                </div>
                <div className="flex items-start gap-2">
                  <span className="w-5 h-5 rounded bg-indigo-950/50 text-indigo-400 font-bold flex items-center justify-center shrink-0">2</span>
                  <p>
                    <strong className="text-gray-200">视角转换与场景缩放:</strong> 用<strong className="text-gray-200">右键/左键空白处拖拽</strong>旋转视角；使用<strong className="text-gray-200 font-bold">滚轮</strong>放大缩小场景。
                  </p>
                </div>
                <div className="flex items-start gap-2">
                  <span className="w-5 h-5 rounded bg-indigo-950/50 text-indigo-400 font-bold flex items-center justify-center shrink-0">3</span>
                  <p>
                    <strong className="text-gray-200 font-bold">工学数据测量与警示:</strong> 选中任意家具时，系统将动态投影其<strong className="text-emerald-400">距4壁墙体的实时距离 (cm)</strong>。若通道过窄（低于40cm），系统将智能亮起红色避让警示！
                  </p>
                </div>
                <div className="flex items-start gap-2">
                  <span className="w-5 h-5 rounded bg-indigo-950/50 text-indigo-400 font-bold flex items-center justify-center shrink-0">4</span>
                  <p>
                    <strong className="text-gray-200 font-bold">光照时间模拟:</strong> 在顶部切换 清晨、中午、黄昏、夜晚 效果，夜晚模式更可自动点亮桌灯与落地灯！
                  </p>
                </div>
              </div>
            </div>

            {/* Footer */}
            <div className="bg-[#181818] px-6 py-4 flex justify-between items-center border-t border-[#222]">
              <span className="text-[11px] text-gray-500 font-mono">Designed for gzlixiaochao@gmail.com</span>
              <button
                onClick={() => setShowGuide(false)}
                className="bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs px-5 py-2 rounded-xl transition-all shadow-md shadow-indigo-950/50 cursor-pointer"
              >
                立即开始设计
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Floating Info trigger */}
      <button
        onClick={() => setShowGuide(true)}
        className="fixed bottom-4 right-4 z-40 w-10 h-10 rounded-full bg-[#181818] hover:bg-zinc-800 border border-[#333] shadow-2xl flex items-center justify-center text-indigo-400 transition-all hover:scale-105 cursor-pointer"
        title="打开用户指引"
      >
        <HelpCircle className="w-5 h-5" />
      </button>
    </div>
  );
}
