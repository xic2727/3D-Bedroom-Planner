/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import {
  Eye,
  Compass,
  Layout,
  Sunrise,
  Sun,
  Sunset,
  Moon,
  Grid,
  Ruler,
  RefreshCw,
  Download,
  Share2,
  Save,
  FolderOpen,
  Trash2,
  Plus,
  Check,
  ChevronDown,
} from 'lucide-react';
import { ViewMode, LightingPreset, SavedLayout } from '../types';

interface ToolbarProps {
  viewMode: ViewMode;
  onViewModeChange: (mode: ViewMode) => void;
  lightingPreset: LightingPreset;
  onLightingPresetChange: (preset: LightingPreset) => void;
  showGrid: boolean;
  onToggleGrid: () => void;
  showDimensions: boolean;
  onToggleDimensions: () => void;
  snapToGrid: boolean;
  onToggleSnap: () => void;
  onReset: () => void;
  onExport: (theme: 'blueprint' | 'monochrome') => void;
  
  // Layout Save/Load features
  savedLayouts: SavedLayout[];
  currentLayoutId: string | null;
  onSaveLayout: (name: string) => void;
  onLoadLayout: (id: string) => void;
  onDeleteLayout: (id: string) => void;
  onCreateNewLayout: () => void;
}

export default function Toolbar({
  viewMode,
  onViewModeChange,
  lightingPreset,
  onLightingPresetChange,
  showGrid,
  onToggleGrid,
  showDimensions,
  onToggleDimensions,
  snapToGrid,
  onToggleSnap,
  onReset,
  onExport,
  savedLayouts,
  currentLayoutId,
  onSaveLayout,
  onLoadLayout,
  onDeleteLayout,
  onCreateNewLayout,
}: ToolbarProps) {
  const [isLayoutDropdownOpen, setIsLayoutDropdownOpen] = useState(false);
  const [newLayoutName, setNewLayoutName] = useState('');

  return (
    <header className="bg-[#121212] border-b border-[#222] px-6 py-3.5 flex flex-wrap items-center justify-between gap-4 shadow-xl select-none text-gray-200">
      {/* Brand Logo & Name */}
      <div className="flex items-center gap-2.5">
        <div className="w-9 h-9 rounded-xl bg-indigo-600 flex items-center justify-center text-white shadow-md shadow-indigo-900/30">
          <Compass className="w-5 h-5 animate-spin-slow" />
        </div>
        <div>
          <h1 className="text-base font-bold text-white tracking-tight">卧室 3D 智能规划空间</h1>
          <p className="text-[10px] text-gray-400 font-medium tracking-widest uppercase">RoomCraft Pro • gzlixiaochao</p>
        </div>
      </div>

      {/* Perspective / View Controls */}
      <div className="flex items-center bg-[#181818] p-1 rounded-xl border border-[#2c2c2e]">
        <button
          onClick={() => onViewModeChange('3d')}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
            viewMode === '3d'
              ? 'bg-indigo-600 text-white shadow-md'
              : 'text-gray-400 hover:text-white hover:bg-zinc-800/60'
          }`}
          title="3D 透视视图"
        >
          <Eye className="w-3.5 h-3.5" />
          <span>3D 透视</span>
        </button>
        <button
          onClick={() => onViewModeChange('ortho')}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
            viewMode === 'ortho'
              ? 'bg-indigo-600 text-white shadow-md'
              : 'text-gray-400 hover:text-white hover:bg-zinc-800/60'
          }`}
          title="3D 正交轴测图"
        >
          <Compass className="w-3.5 h-3.5" />
          <span>轴测投影</span>
        </button>
        <button
          onClick={() => onViewModeChange('2d')}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
            viewMode === '2d'
              ? 'bg-indigo-600 text-white shadow-md'
              : 'text-gray-400 hover:text-white hover:bg-zinc-800/60'
          }`}
          title="2D 顶视平面图"
        >
          <Layout className="w-3.5 h-3.5" />
          <span>2D 顶视</span>
        </button>
      </div>

      {/* Layout Management Dropdown */}
      <div className="relative">
        <button
          onClick={() => setIsLayoutDropdownOpen(!isLayoutDropdownOpen)}
          className={`flex items-center gap-2 px-3.5 py-1.5 rounded-xl border text-xs font-semibold transition-all ${
            isLayoutDropdownOpen || currentLayoutId
              ? 'bg-indigo-950/40 border-indigo-500/40 text-indigo-400'
              : 'bg-[#181818] border-[#333] text-gray-300 hover:text-white hover:bg-zinc-800'
          }`}
          title="布局方案管理"
        >
          <FolderOpen className="w-3.5 h-3.5" />
          <span className="max-w-[120px] truncate">
            {currentLayoutId
              ? `${savedLayouts.find((l) => l.id === currentLayoutId)?.name || '未命名'}`
              : '当前未保存方案'}
          </span>
          <ChevronDown className="w-3 h-3 transition-transform duration-200" style={{ transform: isLayoutDropdownOpen ? 'rotate(180deg)' : 'none' }} />
        </button>

        {isLayoutDropdownOpen && (
          <>
            {/* Backdrop click handler to close dropdown */}
            <div className="fixed inset-0 z-40" onClick={() => setIsLayoutDropdownOpen(false)} />
            
            <div className="absolute left-0 mt-2 w-72 bg-[#181818] border border-[#2c2c2e] rounded-2xl shadow-2xl p-4 z-50 text-gray-200 space-y-3.5 animate-fade-in">
              {/* Header */}
              <div className="flex items-center justify-between pb-2 border-b border-[#2c2c2e]">
                <span className="text-xs font-bold text-white">方案设计管理 ({savedLayouts.length})</span>
                <button
                  onClick={() => {
                    onCreateNewLayout();
                    setIsLayoutDropdownOpen(false);
                  }}
                  className="flex items-center gap-1 text-[10px] bg-indigo-600 hover:bg-indigo-700 text-white font-bold px-2 py-1 rounded-lg transition-all"
                  title="清空当前画布并新建方案"
                >
                  <Plus className="w-3 h-3" />
                  <span>新建方案</span>
                </button>
              </div>

              {/* Save Current Layout Form */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!newLayoutName.trim()) return;
                  onSaveLayout(newLayoutName.trim());
                  setNewLayoutName('');
                }}
                className="space-y-1.5"
              >
                <label className="text-[10px] text-gray-400 font-bold block">保存当前布局为新方案</label>
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    value={newLayoutName}
                    onChange={(e) => setNewLayoutName(e.target.value)}
                    placeholder="输入方案名称 (如: 极简方案 A)"
                    maxLength={20}
                    className="flex-1 bg-[#252528] border border-[#333] rounded-lg px-2.5 py-1 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-indigo-500"
                  />
                  <button
                    type="submit"
                    disabled={!newLayoutName.trim()}
                    className="bg-indigo-600 hover:bg-indigo-700 disabled:opacity-45 text-white font-bold text-xs px-2.5 py-1 rounded-lg transition-all flex items-center justify-center cursor-pointer"
                  >
                    <Save className="w-3 h-3" />
                  </button>
                </div>
              </form>

              {/* Saved Layouts List */}
              <div className="space-y-1.5">
                <span className="text-[10px] text-gray-400 font-bold block">方案列表 (点击切换)</span>
                {savedLayouts.length === 0 ? (
                  <div className="text-center py-4 bg-[#202022]/40 rounded-xl border border-dashed border-[#333]">
                    <p className="text-[11px] text-gray-500">暂无已保存方案</p>
                    <p className="text-[9px] text-gray-600 mt-0.5">在上方的框中输入名字并点击保存</p>
                  </div>
                ) : (
                  <div className="max-h-48 overflow-y-auto space-y-1 pr-1 custom-scrollbar">
                    {savedLayouts.map((layout) => {
                      const isActive = layout.id === currentLayoutId;
                      return (
                        <div
                          key={layout.id}
                          className={`group flex items-center justify-between p-2 rounded-xl border text-xs transition-all ${
                            isActive
                              ? 'bg-indigo-950/30 border-indigo-500/40 text-white'
                              : 'bg-[#202022]/40 border-transparent hover:bg-zinc-800/80 text-gray-300'
                          }`}
                        >
                          <button
                            onClick={() => {
                              onLoadLayout(layout.id);
                              setIsLayoutDropdownOpen(false);
                            }}
                            className="flex-1 text-left min-w-0 pr-2 cursor-pointer py-0.5"
                          >
                            <div className="font-semibold truncate flex items-center gap-1.5">
                              {isActive && <Check className="w-3.5 h-3.5 text-indigo-400 shrink-0" />}
                              <span className="truncate">{layout.name}</span>
                            </div>
                            <span className="text-[9px] text-gray-500 font-mono">
                              {new Date(layout.createdAt).toLocaleDateString()} {new Date(layout.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                            </span>
                          </button>
                          <button
                            onClick={() => {
                              if (window.confirm(`确定要删除方案 "${layout.name}" 吗？`)) {
                                onDeleteLayout(layout.id);
                              }
                            }}
                            className="p-1 text-gray-500 hover:text-red-400 rounded-lg hover:bg-red-950/20 opacity-0 group-hover:opacity-100 focus:opacity-100 transition-all cursor-pointer"
                            title="删除该方案"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </>
        )}
      </div>

      {/* Lighting / Time Simulation */}
      <div className="flex items-center bg-[#181818] p-1 rounded-xl border border-[#2c2c2e]">
        <button
          onClick={() => onLightingPresetChange('morning')}
          className={`p-1.5 rounded-lg transition-all ${
            lightingPreset === 'morning'
              ? 'bg-[#2a2a2a] text-amber-400 shadow-sm'
              : 'text-gray-400 hover:text-white hover:bg-zinc-800/60'
          }`}
          title="清晨光照 (Morning)"
        >
          <Sunrise className="w-4 h-4" />
        </button>
        <button
          onClick={() => onLightingPresetChange('midday')}
          className={`p-1.5 rounded-lg transition-all ${
            lightingPreset === 'midday'
              ? 'bg-[#2a2a2a] text-yellow-400 shadow-sm'
              : 'text-gray-400 hover:text-white hover:bg-zinc-800/60'
          }`}
          title="正午光照 (Midday)"
        >
          <Sun className="w-4 h-4" />
        </button>
        <button
          onClick={() => onLightingPresetChange('evening')}
          className={`p-1.5 rounded-lg transition-all ${
            lightingPreset === 'evening'
              ? 'bg-[#2a2a2a] text-orange-400 shadow-sm'
              : 'text-gray-400 hover:text-white hover:bg-zinc-800/60'
          }`}
          title="黄昏落日 (Evening)"
        >
          <Sunset className="w-4 h-4" />
        </button>
        <button
          onClick={() => onLightingPresetChange('night')}
          className={`p-1.5 rounded-lg transition-all ${
            lightingPreset === 'night'
              ? 'bg-[#2a2a2a] text-indigo-400 shadow-sm'
              : 'text-gray-400 hover:text-white hover:bg-zinc-800/60'
          }`}
          title="温馨夜晚 (Night Local Lights)"
        >
          <Moon className="w-4 h-4" />
        </button>
      </div>

      {/* Helper Toggles */}
      <div className="flex items-center gap-1.5">
        {/* Dimensions Toggle */}
        <button
          onClick={onToggleDimensions}
          className={`p-2 rounded-xl border transition-all ${
            showDimensions
              ? 'bg-indigo-950/50 border-indigo-500/40 text-indigo-400'
              : 'bg-[#181818] border-[#333] text-gray-400 hover:text-white hover:bg-zinc-800'
          }`}
          title="实时测量数据标注"
        >
          <Ruler className="w-4 h-4" />
        </button>

        {/* Grid Toggle */}
        <button
          onClick={onToggleGrid}
          className={`p-2 rounded-xl border transition-all ${
            showGrid
              ? 'bg-indigo-950/50 border-indigo-500/40 text-indigo-400'
              : 'bg-[#181818] border-[#333] text-gray-400 hover:text-white hover:bg-zinc-800'
          }`}
          title="显示地面网格"
        >
          <Grid className="w-4 h-4" />
        </button>

        {/* Snap Toggle */}
        <button
          onClick={onToggleSnap}
          className={`px-3 py-1.5 rounded-xl border text-xs font-semibold transition-all flex items-center gap-1 ${
            snapToGrid
              ? 'bg-emerald-950/40 border-emerald-500/40 text-emerald-400'
              : 'bg-[#181818] border-[#333] text-gray-400 hover:text-white hover:bg-zinc-800'
          }`}
          title="网格吸附(5cm步进)"
        >
          <span className={`w-1.5 h-1.5 rounded-full ${snapToGrid ? 'bg-emerald-400' : 'bg-gray-500'}`} />
          <span>网格吸附</span>
        </button>
      </div>

      {/* Export & Actions */}
      <div className="flex items-center gap-2">
        {/* Export Dropdown buttons */}
        <div className="relative group">
          <button className="flex items-center gap-1.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs px-3.5 py-2 rounded-xl transition-all shadow-md shadow-indigo-900/30">
            <Download className="w-3.5 h-3.5" />
            <span>导出户型图 (Export)</span>
          </button>
          <div className="absolute right-0 top-full mt-1.5 hidden group-hover:block bg-[#181818] border border-[#222] rounded-xl shadow-2xl py-1.5 w-48 z-50">
            <button
              onClick={() => onExport('blueprint')}
              className="w-full text-left px-4 py-2 hover:bg-zinc-800/80 text-xs text-gray-200 font-semibold flex items-center gap-2 transition-all"
            >
              <div className="w-2.5 h-2.5 rounded-full bg-[#0d1b2a] border border-gray-500" />
              经典工程蓝图样式
            </button>
            <button
              onClick={() => onExport('monochrome')}
              className="w-full text-left px-4 py-2 hover:bg-zinc-800/80 text-xs text-gray-200 font-semibold flex items-center gap-2 transition-all"
            >
              <div className="w-2.5 h-2.5 rounded-full bg-zinc-900 border border-gray-600" />
              黑白极简CAD图纸
            </button>
          </div>
        </div>

        {/* Reset */}
        <button
          onClick={onReset}
          className="flex items-center gap-1.5 border border-[#333] bg-[#181818] hover:bg-zinc-800 text-gray-300 hover:text-white font-semibold text-xs px-3 py-2 rounded-xl transition-all"
          title="清空场景中的所有家具"
        >
          <RefreshCw className="w-3.5 h-3.5 animate-pulse-slow" />
          <span>重置</span>
        </button>
      </div>
    </header>
  );
}
