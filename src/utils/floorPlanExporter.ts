/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { FurnitureItem } from '../types';

interface ExportOptions {
  theme: 'blueprint' | 'monochrome';
  showLabels: boolean;
  showDimensions: boolean;
  title?: string;
}

export function drawFloorPlanToCanvas(
  items: FurnitureItem[],
  options: ExportOptions
): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = 900;
  canvas.height = 900;
  const ctx = canvas.getContext('2d')!;

  const { theme, showLabels, showDimensions, title = '卧室室内排布图' } = options;

  // Style Themes
  const colors = {
    bg: theme === 'blueprint' ? '#0d1b2a' : '#ffffff',
    grid: theme === 'blueprint' ? 'rgba(0, 180, 216, 0.15)' : 'rgba(0, 0, 0, 0.05)',
    wall: theme === 'blueprint' ? '#1b4965' : '#333333',
    wallFill: theme === 'blueprint' ? '#14354b' : '#e0e0e0',
    window: theme === 'blueprint' ? '#00b4d8' : '#85c1e9',
    door: theme === 'blueprint' ? '#90e0ef' : '#a04000',
    textMain: theme === 'blueprint' ? '#ffffff' : '#111111',
    textMuted: theme === 'blueprint' ? '#90e0ef' : '#666666',
    dimLine: theme === 'blueprint' ? '#ffb703' : '#e74c3c',
    furnitureStroke: theme === 'blueprint' ? '#00b4d8' : '#2c3e50',
    furnitureFill: {
      bed: theme === 'blueprint' ? 'rgba(0, 180, 216, 0.2)' : '#f2f4f4',
      nightstand: theme === 'blueprint' ? 'rgba(144, 224, 239, 0.2)' : '#ebf5fb',
      desk: theme === 'blueprint' ? 'rgba(144, 224, 239, 0.2)' : '#fef9e7',
      chair: theme === 'blueprint' ? 'rgba(255, 255, 255, 0.15)' : '#eaecee',
      sofa: theme === 'blueprint' ? 'rgba(0, 180, 216, 0.25)' : '#e8f8f5',
      rug: theme === 'blueprint' ? 'rgba(255, 183, 3, 0.1)' : '#fdf2e9',
      plant: theme === 'blueprint' ? 'rgba(46, 204, 113, 0.15)' : '#e8f8f5',
      lamp: theme === 'blueprint' ? 'rgba(255, 242, 0, 0.15)' : '#fcf3cf',
      bookcase: theme === 'blueprint' ? 'rgba(0, 180, 216, 0.15)' : '#f4ecf7',
      ac_indoor: theme === 'blueprint' ? 'rgba(173, 216, 230, 0.25)' : '#f8f9fa',
      student_desk: theme === 'blueprint' ? 'rgba(230, 180, 120, 0.2)' : '#fdf2e9',
      student_chair: theme === 'blueprint' ? 'rgba(230, 140, 90, 0.2)' : '#fbeee6',
      single_bed: theme === 'blueprint' ? 'rgba(0, 180, 216, 0.2)' : '#fcfcfc',
      corner_bookcase: theme === 'blueprint' ? 'rgba(230, 180, 120, 0.15)' : '#fcf3e8',
      ceiling_fan_light: theme === 'blueprint' ? 'rgba(255, 236, 179, 0.25)' : '#fff9e6',
      children_wood_bed: theme === 'blueprint' ? 'rgba(0, 180, 216, 0.2)' : '#faf5f0',
      children_wood_bed_135_200: theme === 'blueprint' ? 'rgba(0, 180, 216, 0.2)' : '#faf5f0',
      children_wood_bed_120_200: theme === 'blueprint' ? 'rgba(0, 180, 216, 0.2)' : '#faf5f0',
      children_wood_bed_120_180: theme === 'blueprint' ? 'rgba(0, 180, 216, 0.2)' : '#faf5f0',
      princess_kids_bed_135: theme === 'blueprint' ? 'rgba(0, 180, 216, 0.2)' : '#faf5f0',
      princess_kids_bed_150: theme === 'blueprint' ? 'rgba(0, 180, 216, 0.2)' : '#faf5f0',
      corner_bookshelf: theme === 'blueprint' ? 'rgba(230, 180, 120, 0.15)' : '#fdf2e9',
      bookshelf_1: theme === 'blueprint' ? 'rgba(230, 180, 120, 0.15)' : '#fdf2e9',
      bookshelf_2: theme === 'blueprint' ? 'rgba(230, 180, 120, 0.15)' : '#fdf2e9',
      bookshelf_3: theme === 'blueprint' ? 'rgba(230, 180, 120, 0.15)' : '#fdf2e9',
      single_column_cabinet: theme === 'blueprint' ? 'rgba(230, 180, 120, 0.15)' : '#fdf2e9',
      single_column_tall_cabinet: theme === 'blueprint' ? 'rgba(230, 180, 120, 0.15)' : '#fdf2e9',
      children_wide_storage_cabinet: theme === 'blueprint' ? 'rgba(230, 180, 120, 0.15)' : '#fdf2e9',
      children_narrow_storage_cabinet: theme === 'blueprint' ? 'rgba(230, 180, 120, 0.15)' : '#fdf2e9',
      bed_150_200: theme === 'blueprint' ? 'rgba(0, 180, 216, 0.2)' : '#f2f4f4',
    } as Record<string, string>,
  };

  // 1. Draw Background
  ctx.fillStyle = colors.bg;
  ctx.fillRect(0, 0, 900, 900);

  // Math scale configuration
  // Room L = 330cm, W = 310cm
  // Scale factor: 1.95 pixels per cm
  const scale = 1.95;
  const roomL = 330;
  const roomW = 310;

  // Pixel dims of room
  const roomLPx = roomL * scale; // 643.5 px
  const roomWPx = roomW * scale; // 604.5 px

  // Centering offsets
  const startX = (900 - roomLPx) / 2; // ~128
  const startY = (900 - roomWPx) / 2; // ~147

  // Helper coordinate conversions
  // Map standard Three.js meters to Canvas pixels
  // Center is (0,0) in Three.js
  const toCanvasX = (threeX: number) => 450 + threeX * 100 * scale;
  const toCanvasY = (threeZ: number) => 450 + threeZ * 100 * scale;
  const toCanvasLen = (meters: number) => meters * 100 * scale;

  // 2. Draw Blueprint Grid Lines
  ctx.strokeStyle = colors.grid;
  ctx.lineWidth = 1;
  const gridSize = 50 * scale; // 50cm grid
  for (let x = startX - gridSize; x < startX + roomLPx + gridSize; x += gridSize) {
    ctx.beginPath();
    ctx.moveTo(x, startY - gridSize);
    ctx.lineTo(x, startY + roomWPx + gridSize);
    ctx.stroke();
  }
  for (let y = startY - gridSize; y < startY + roomWPx + gridSize; y += gridSize) {
    ctx.beginPath();
    ctx.moveTo(startX - gridSize, y);
    ctx.lineTo(startX + roomLPx + gridSize, y);
    ctx.stroke();
  }

  // 3. Draw Room Furniture (Back Layer: Rugs first so items draw over them)
  const sortedItems = [...items].sort((a, b) => {
    if (a.type === 'rug') return -1;
    if (b.type === 'rug') return 1;
    return 0;
  });

  sortedItems.forEach((item) => {
    const cx = toCanvasX(item.x);
    const cy = toCanvasY(item.z);
    const iw = toCanvasLen(item.width);
    const id = toCanvasLen(item.depth);

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(item.rotation);

    // Draw furniture box
    ctx.fillStyle = colors.furnitureFill[item.type] || 'rgba(150, 150, 150, 0.2)';
    ctx.strokeStyle = colors.furnitureStroke;
    ctx.lineWidth = 2;

    ctx.beginPath();
    ctx.rect(-iw / 2, -id / 2, iw, id);
    ctx.fill();
    ctx.stroke();

    // Custom Architectural Symbols for items
    if (item.type === 'bed' || item.type === 'bed_150_200') {
      // Draw headboard
      ctx.fillStyle = colors.wall;
      ctx.fillRect(-iw / 2, -id / 2, iw, id * 0.08);

      // Draw pillows
      ctx.fillStyle = theme === 'blueprint' ? 'transparent' : '#ffffff';
      ctx.strokeStyle = colors.furnitureStroke;
      ctx.lineWidth = 1.5;

      const pilW = iw * 0.32;
      const pilH = id * 0.16;
      ctx.strokeRect(-iw * 0.38, -id / 2 + id * 0.12, pilW, pilH);
      ctx.strokeRect(iw * 0.38 - pilW, -id / 2 + id * 0.12, pilW, pilH);

      // Blanket cross fold lines
      ctx.beginPath();
      ctx.moveTo(-iw / 2, id * 0.05);
      ctx.lineTo(iw / 2, id * 0.05);
      ctx.moveTo(-iw / 2, id * 0.05);
      ctx.lineTo(0, id * 0.25);
      ctx.lineTo(iw / 2, id * 0.05);
      ctx.stroke();
    } else if (item.type === 'sofa') {
      // Draw sofa arms and back
      ctx.strokeRect(-iw / 2, -id / 2, iw * 0.15, id);
      ctx.strokeRect(iw / 2 - iw * 0.15, -id / 2, iw * 0.15, id);
      ctx.strokeRect(-iw / 2, -id / 2, iw, id * 0.22);
    } else if (item.type === 'desk') {
      // Draw drawer compartment indicator
      ctx.strokeRect(-iw / 2 + 2, -id / 2 + 2, iw * 0.25, id - 4);
      // Small keyboard/laptop circle outline
      ctx.strokeRect(-12, -8, 24, 16);
    } else if (item.type === 'plant') {
      // Draw leaf spokes
      ctx.strokeStyle = theme === 'blueprint' ? '#00e676' : '#27ae60';
      ctx.lineWidth = 1.5;
      for (let a = 0; a < 6; a++) {
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(
          Math.cos((a * Math.PI) / 3) * (iw * 0.45),
          Math.sin((a * Math.PI) / 3) * (iw * 0.45)
        );
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.arc(0, 0, iw * 0.22, 0, Math.PI * 2);
      ctx.fillStyle = colors.furnitureFill.plant;
      ctx.fill();
      ctx.stroke();
    } else if (item.type === 'lamp') {
      // Small visual circle of light spread
      ctx.beginPath();
      ctx.arc(0, 0, iw * 0.4, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = theme === 'blueprint' ? 'rgba(255,220,0,0.2)' : 'rgba(252,243,191,0.5)';
      ctx.fill();
    } else if (item.type === 'ac_indoor') {
      // Draw 2 thin lines for the vent flap inside the AC rectangle
      ctx.strokeStyle = colors.furnitureStroke;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(-iw * 0.45, -id * 0.1);
      ctx.lineTo(iw * 0.45, -id * 0.1);
      ctx.moveTo(-iw * 0.45, id * 0.15);
      ctx.lineTo(iw * 0.45, id * 0.15);
      ctx.stroke();
    } else if (item.type === 'bookshelf_1' || item.type === 'bookshelf_3') {
      // Draw 3-column divider lines and backboard shelf details
      ctx.strokeStyle = colors.furnitureStroke;
      ctx.lineWidth = 1;
      ctx.beginPath();
      // 2 vertical column dividers
      ctx.moveTo(-iw * 0.19, -id / 2);
      ctx.lineTo(-iw * 0.19, id / 2);
      ctx.moveTo(iw * 0.19, -id / 2);
      ctx.lineTo(iw * 0.19, id / 2);
      // Backboard depth line
      ctx.moveTo(-iw / 2, -id / 2 + 4);
      ctx.lineTo(iw / 2, -id / 2 + 4);
      ctx.stroke();
    } else if (item.type === 'bookshelf_2') {
      // Draw drawer line and backboard depth line
      ctx.strokeStyle = colors.furnitureStroke;
      ctx.lineWidth = 1;
      ctx.beginPath();
      // Backboard depth line
      ctx.moveTo(-iw / 2, -id / 2 + 4);
      ctx.lineTo(iw / 2, -id / 2 + 4);
      // Front drawer face line
      ctx.moveTo(-iw / 2, id / 2 - 6);
      ctx.lineTo(iw / 2, id / 2 - 6);
      // Middle handle mark
      ctx.moveTo(0, id / 2 - 6);
      ctx.lineTo(0, id / 2);
      ctx.stroke();
    } else if (item.type === 'single_column_cabinet' || item.type === 'single_column_tall_cabinet') {
      // Draw backboard depth line
      ctx.strokeStyle = colors.furnitureStroke;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(-iw / 2, -id / 2 + 4);
      ctx.lineTo(iw / 2, -id / 2 + 4);
      ctx.stroke();
    } else if (item.type === 'student_desk') {
      // Draw a line on the back for the bookshelf partition, and drawer divider
      ctx.strokeStyle = colors.furnitureStroke;
      ctx.lineWidth = 1;
      ctx.beginPath();
      // Back shelf line (roughly 1/3 of total desk depth)
      ctx.moveTo(-iw * 0.5, -id * 0.15);
      ctx.lineTo(iw * 0.5, -id * 0.15);
      // Small vertical dividers on the bookshelf area
      ctx.moveTo(-iw * 0.15, -id * 0.5);
      ctx.lineTo(-iw * 0.15, -id * 0.15);
      ctx.moveTo(iw * 0.2, -id * 0.5);
      ctx.lineTo(iw * 0.2, -id * 0.15);
      ctx.stroke();
    } else if (item.type === 'student_chair') {
      // Draw split dual-backrest shape and armrests
      ctx.strokeStyle = colors.furnitureStroke;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      // Left armrest
      ctx.moveTo(-iw * 0.45, -id * 0.2);
      ctx.lineTo(-iw * 0.45, id * 0.2);
      // Right armrest
      ctx.moveTo(iw * 0.45, -id * 0.2);
      ctx.lineTo(iw * 0.45, id * 0.2);
      // Footrest curve at the front
      ctx.moveTo(-iw * 0.3, id * 0.35);
      ctx.lineTo(iw * 0.3, id * 0.35);
      ctx.stroke();

      // Backrests
      ctx.beginPath();
      ctx.arc(-iw * 0.15, -id * 0.35, iw * 0.14, 0, Math.PI * 2);
      ctx.arc(iw * 0.15, -id * 0.35, iw * 0.14, 0, Math.PI * 2);
      ctx.stroke();
    } else if (item.type === 'single_bed') {
      // Draw headboard
      ctx.fillStyle = colors.wall;
      ctx.fillRect(-iw / 2, -id / 2, iw, id * 0.08);

      // Draw one pillow
      ctx.fillStyle = theme === 'blueprint' ? 'transparent' : '#ffffff';
      ctx.strokeStyle = colors.furnitureStroke;
      ctx.lineWidth = 1.5;

      const pilW = iw * 0.55;
      const pilH = id * 0.16;
      ctx.strokeRect(-pilW / 2, -id / 2 + id * 0.12, pilW, pilH);

      // Blanket fold line
      ctx.beginPath();
      ctx.moveTo(-iw / 2, id * 0.1);
      ctx.lineTo(iw / 2, id * 0.1);
      ctx.stroke();
    } else if (
      item.type === 'children_wood_bed' ||
      item.type === 'children_wood_bed_135_200' ||
      item.type === 'children_wood_bed_120_200' ||
      item.type === 'children_wood_bed_120_180' ||
      item.type === 'princess_kids_bed_135' ||
      item.type === 'princess_kids_bed_150'
    ) {
      // Draw headboard cushion part
      ctx.fillStyle = theme === 'blueprint' ? 'rgba(74, 117, 89, 0.25)' : '#e4eee6'; // very soft green/sage background
      ctx.fillRect(-iw / 2 + 8, -id / 2, iw - 16, id * 0.08);
      ctx.strokeStyle = colors.furnitureStroke;
      ctx.strokeRect(-iw / 2 + 8, -id / 2, iw - 16, id * 0.08);

      // Draw wood posts for headboard (left & right) with a bit of overhang
      ctx.fillStyle = theme === 'blueprint' ? 'rgba(196, 164, 130, 0.5)' : '#c4a482';
      ctx.fillRect(-iw / 2, -id / 2 - 4, 8, id * 0.12);
      ctx.strokeRect(-iw / 2, -id / 2 - 4, 8, id * 0.12);
      ctx.fillRect(iw / 2 - 8, -id / 2 - 4, 8, id * 0.12);
      ctx.strokeRect(iw / 2 - 8, -id / 2 - 4, 8, id * 0.12);
      
      // Draw wood posts for footboard (left & right)
      ctx.fillRect(-iw / 2, id / 2 - id * 0.08, 8, id * 0.10);
      ctx.strokeRect(-iw / 2, id / 2 - id * 0.08, 8, id * 0.10);
      ctx.fillRect(iw / 2 - 8, id / 2 - id * 0.08, 8, id * 0.10);
      ctx.strokeRect(iw / 2 - 8, id / 2 - id * 0.08, 8, id * 0.10);

      // Footboard frame connect
      ctx.strokeRect(-iw / 2 + 8, id / 2 - id * 0.06, iw - 16, id * 0.04);

      // Draw two pillows (child bed, nicely spaced)
      ctx.fillStyle = theme === 'blueprint' ? 'transparent' : '#ffffff';
      const pilW = iw * 0.35;
      const pilH = id * 0.14;
      ctx.strokeRect(-iw * 0.4, -id / 2 + id * 0.12, pilW, pilH);
      ctx.strokeRect(iw * 0.4 - pilW, -id / 2 + id * 0.12, pilW, pilH);

      // Blanket curve fold
      ctx.beginPath();
      ctx.moveTo(-iw / 2 + 8, id * 0.08);
      ctx.lineTo(iw / 2 - 8, id * 0.08);
      ctx.stroke();
    } else if (item.type === 'corner_bookcase') {
      ctx.strokeStyle = colors.furnitureStroke;
      ctx.lineWidth = 1.5;
      
      // Draw perpendicular L-shape dividers to indicate a corner unit
      ctx.beginPath();
      ctx.moveTo(-iw / 2, -id / 2);
      ctx.lineTo(-iw / 2, id / 2);
      ctx.lineTo(iw / 2, id / 2);
      ctx.stroke();

      // Inner corner lines (nested L)
      ctx.beginPath();
      ctx.moveTo(-iw / 2 + 10, -id / 2 + 10);
      ctx.lineTo(-iw / 2 + 10, id / 2 - 10);
      ctx.lineTo(iw / 2 - 10, id / 2 - 10);
      ctx.stroke();

      // Diagonal line for structure
      ctx.beginPath();
      ctx.moveTo(-iw / 2, id / 2);
      ctx.lineTo(iw / 2, -id / 2);
      ctx.strokeStyle = theme === 'blueprint' ? 'rgba(0,180,216,0.3)' : '#e5e8e8';
      ctx.stroke();
    } else if (item.type === 'corner_bookshelf') {
      ctx.strokeStyle = colors.furnitureStroke;
      ctx.lineWidth = 1.4;

      const backX = -iw / 2;
      const backY = -id / 2;
      const frontX = iw / 2;
      const frontY = id / 2;
      const wPost = (25 / 58) * iw; // 25cm out of 58cm total

      // Draw L-shape outer boundary
      ctx.beginPath();
      ctx.moveTo(backX, backY);
      ctx.lineTo(frontX, backY);
      ctx.lineTo(frontX, backY + wPost);
      ctx.lineTo(backX + wPost, backY + wPost);
      ctx.lineTo(backX + wPost, frontY);
      ctx.lineTo(backX, frontY);
      ctx.closePath();
      
      ctx.fillStyle = theme === 'blueprint' ? 'rgba(230, 180, 120, 0.25)' : '#faf3e8';
      ctx.fill();
      ctx.stroke();

      // Inner dividers to show books/sections
      ctx.beginPath();
      ctx.moveTo(backX + wPost, backY + wPost);
      ctx.lineTo(backX + wPost, backY);
      ctx.moveTo(backX + wPost, backY + wPost);
      ctx.lineTo(backX, backY + wPost);
      ctx.strokeStyle = theme === 'blueprint' ? 'rgba(230, 180, 120, 0.4)' : '#d5c4b1';
      ctx.stroke();

      // Draw little books on shelves
      ctx.strokeStyle = colors.furnitureStroke;
      ctx.lineWidth = 1;
      
      // Draw books along left wing
      ctx.fillStyle = theme === 'blueprint' ? 'transparent' : '#c39bd3';
      ctx.fillRect(backX + 6, backY + wPost + 6, 8, frontY - (backY + wPost) - 12);
      ctx.strokeRect(backX + 6, backY + wPost + 6, 8, frontY - (backY + wPost) - 12);

      // Draw books along right wing
      ctx.fillStyle = theme === 'blueprint' ? 'transparent' : '#f8c471';
      ctx.fillRect(backX + wPost + 6, backY + 6, frontX - (backX + wPost) - 12, 8);
      ctx.strokeRect(backX + wPost + 6, backY + 6, frontX - (backX + wPost) - 12, 8);
    } else if (item.type === 'ceiling_fan_light') {
      ctx.strokeStyle = colors.furnitureStroke;
      ctx.lineWidth = 1.2;

      // Draw outer dashed circle showing the sweep area of the fan
      ctx.beginPath();
      ctx.arc(0, 0, Math.min(iw, id) * 0.48, 0, Math.PI * 2);
      ctx.setLineDash([4, 4]);
      ctx.stroke();
      ctx.setLineDash([]); // Reset dash

      // Draw the central circular lamp
      ctx.beginPath();
      ctx.arc(0, 0, Math.min(iw, id) * 0.18, 0, Math.PI * 2);
      ctx.fillStyle = theme === 'blueprint' ? 'rgba(255, 236, 179, 0.4)' : '#ffffff';
      ctx.fill();
      ctx.stroke();

      // Draw 3 curved fan blades radiating outwards
      for (let b = 0; b < 3; b++) {
        const angle = (b * Math.PI * 2) / 3;
        ctx.beginPath();
        // Base of blade near center
        const startX = Math.cos(angle) * (Math.min(iw, id) * 0.18);
        const startY = Math.sin(angle) * (Math.min(iw, id) * 0.18);
        // Tip of blade
        const tipX = Math.cos(angle + 0.35) * (Math.min(iw, id) * 0.46);
        const tipY = Math.sin(angle + 0.35) * (Math.min(iw, id) * 0.46);
        // Control point for curve
        const ctrlX = Math.cos(angle + 0.6) * (Math.min(iw, id) * 0.32);
        const ctrlY = Math.sin(angle + 0.6) * (Math.min(iw, id) * 0.32);

        ctx.moveTo(startX, startY);
        ctx.quadraticCurveTo(ctrlX, ctrlY, tipX, tipY);
        ctx.stroke();
      }
    }

    // Label the item inside
    if (showLabels) {
      ctx.rotate(-item.rotation); // un-rotate to keep text upright
      ctx.fillStyle = colors.textMain;
      ctx.font = 'bold 11px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      const chLabel =
        item.type === 'bed'
          ? '双人床'
          : item.type === 'nightstand'
          ? '床头柜'
          : item.type === 'desk'
          ? '书桌'
          : item.type === 'chair'
          ? '椅子'
          : item.type === 'sofa'
          ? '单人沙发'
          : item.type === 'rug'
          ? '地毯'
          : item.type === 'plant'
          ? '绿植'
          : item.type === 'lamp'
          ? '落地灯'
          : item.type === 'ac_indoor'
          ? '壁挂空调'
          : item.type === 'student_desk'
          ? '青木学习桌'
          : item.type === 'student_chair'
          ? '智研学习椅'
          : item.type === 'single_bed'
          ? '单人床'
          : item.type === 'corner_bookcase'
          ? '转角书柜'
          : item.type === 'ceiling_fan_light'
          ? '吊扇灯'
          : item.type === 'children_wood_bed'
          ? '儿童实木床 (1.5m)'
          : item.type === 'children_wood_bed_135_200'
          ? '儿童实木床 (1.35m×2.0m)'
          : item.type === 'children_wood_bed_120_200'
          ? '儿童实木床 (1.2m×2.0m)'
          : item.type === 'children_wood_bed_120_180'
          ? '儿童实木床 (1.2m×1.8m)'
          : item.type === 'corner_bookshelf'
          ? '转角书架'
          : item.type === 'bookshelf_1'
          ? '书架1 (123×33cm)'
          : item.type === 'bookshelf_2'
          ? '书架2 (61×33cm)'
          : item.type === 'bookshelf_3'
          ? '书架3 (123×33cm)'
          : item.type === 'single_column_cabinet'
          ? '单列组合矮柜 (42×33cm)'
          : item.type === 'single_column_tall_cabinet'
          ? '单列组合高柜 (42×33cm)'
          : item.type === 'children_wide_storage_cabinet'
          ? '儿童宽置物柜 (75×32cm)'
          : item.type === 'children_narrow_storage_cabinet'
          ? '儿童窄置物柜 (38.5×32cm)'
          : '置物柜';

      ctx.fillText(chLabel, 0, -6);

      // Dimension sub-label
      ctx.fillStyle = colors.textMuted;
      ctx.font = '9px monospace';
      const sizeStr = `${Math.round(item.width * 100)}x${Math.round(item.depth * 100)}cm`;
      ctx.fillText(sizeStr, 0, 8);
    }

    ctx.restore();
  });

  // 4. Draw Permanent Room Fixtures
  // 4A. BUILT-IN WARDROBE & ROUNDED CORNER SHELF (衣柜 + 圆弧转角置物架)
  const wardL = 230; // Total length: 230cm
  const mainWardL = 200; // Main sliding door part: 200cm (narrowed shelves means wider doors)
  const shelfL = 30; // Rounded corner shelf: 30cm (narrowed from 40cm)
  const wardD = 60; // Depth: 60cm

  const mainWardLPx = mainWardL * scale;
  const shelfLPx = shelfL * scale;
  const wardDPx = wardD * scale;
  // Wardrobe is at the right of the south wall, next to the 80cm door space and 20cm segment on the left
  const wardX = startX + 100 * scale;
  const wardY = startY + roomWPx - wardDPx;

  // Draw Main Wardrobe (Sliding Door Part)
  ctx.fillStyle = colors.wallFill;
  ctx.strokeStyle = colors.wall;
  ctx.lineWidth = 2.5;

  ctx.beginPath();
  ctx.rect(wardX + shelfLPx, wardY, mainWardLPx, wardDPx);
  ctx.fill();
  ctx.stroke();

  // Draw sliding doors inside the rectangle (two overlapping door tracks)
  ctx.strokeStyle = colors.textMuted;
  ctx.lineWidth = 2.0;

  // Left door track
  ctx.beginPath();
  ctx.roundRect(wardX + shelfLPx + 2, wardY + 6, mainWardLPx / 2 + 6, 6, 2);
  ctx.stroke();

  // Right door track (slightly offset vertically to show overlap)
  ctx.beginPath();
  ctx.roundRect(wardX + shelfLPx + mainWardLPx / 2 - 4, wardY + 15, mainWardLPx / 2 + 2, 6, 2);
  ctx.stroke();

  // Draw handles on sliding doors
  ctx.fillStyle = colors.wall;
  ctx.fillRect(wardX + shelfLPx + mainWardLPx / 2 - 2, wardY + 7, 4, 4);
  ctx.fillRect(wardX + shelfLPx + mainWardLPx / 2, wardY + 16, 4, 4);

  // Draw Rounded Corner Shelf (圆弧置物架)
  ctx.fillStyle = colors.wallFill;
  ctx.strokeStyle = colors.wall;
  ctx.lineWidth = 2.5;

  ctx.beginPath();
  ctx.moveTo(wardX + shelfLPx, wardY + wardDPx); // corner/divider point
  ctx.lineTo(wardX + shelfLPx, wardY); // divider front-left
  // Draw the outer curve of the corner shelf (sweeping from top to left)
  ctx.ellipse(wardX + shelfLPx, wardY + wardDPx, shelfLPx, wardDPx, 0, 1.5 * Math.PI, Math.PI, true);
  ctx.lineTo(wardX + shelfLPx, wardY + wardDPx);
  ctx.fill();
  ctx.stroke();

  // Draw the 3 layers of shelves as nested curves inside the corner shelf
  ctx.strokeStyle = colors.textMuted;
  ctx.lineWidth = 1.2;
  for (let i = 1; i <= 3; i++) {
    const ratio = i / 4;
    ctx.beginPath();
    ctx.ellipse(wardX + shelfLPx, wardY + wardDPx, shelfLPx * ratio, wardDPx * ratio, 0, 1.5 * Math.PI, Math.PI, true);
    ctx.stroke();
  }

  // Text labels
  ctx.fillStyle = colors.textMain;
  ctx.font = 'bold 11px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('整体推拉门衣柜', wardX + shelfLPx + mainWardLPx / 2, wardY + wardDPx / 2 - 8);
  ctx.font = '9px monospace';
  ctx.fillStyle = colors.textMuted;
  ctx.fillText('190×60 cm', wardX + shelfLPx + mainWardLPx / 2, wardY + wardDPx / 2 + 8);

  ctx.fillStyle = colors.textMain;
  ctx.font = 'bold 9px sans-serif';
  ctx.fillText('三层圆弧置物架', wardX + shelfLPx * 0.45, wardY + wardDPx * 0.78);
  ctx.font = '8px monospace';
  ctx.fillStyle = colors.textMuted;
  ctx.fillText('40×60 cm', wardX + shelfLPx * 0.45, wardY + wardDPx * 0.92);


  // 4B. SWINGING DOOR (房门)
  // Placed at bottom-left wall segment (door opening is from 0cm to 100cm, i.e., startX to startX + 100*scale)
  const doorWidth = 100 * scale;
  const doorX = startX; // Door starts exactly from the left corner
  const doorY = startY + roomWPx;

  // Draw door frame openings (just clean breaks)
  ctx.strokeStyle = colors.door;
  ctx.lineWidth = 3;
  ctx.beginPath();
  // Hinge point is on the left
  // Draw door slab swinging open inwards (upward in canvas coordinate)
  ctx.moveTo(doorX, doorY);
  ctx.lineTo(doorX, doorY - doorWidth); // vertical door slab
  ctx.stroke();

  // Swing arc area fill
  ctx.fillStyle = theme === 'blueprint' ? 'rgba(0, 180, 216, 0.12)' : 'rgba(160, 64, 0, 0.1)';
  ctx.beginPath();
  ctx.moveTo(doorX, doorY);
  ctx.arc(doorX, doorY, doorWidth, -Math.PI / 2, 0, false);
  ctx.closePath();
  ctx.fill();

  // Swing arc dashed outline
  ctx.strokeStyle = colors.door;
  ctx.lineWidth = 1;
  ctx.setLineDash([4, 4]);
  ctx.beginPath();
  ctx.arc(doorX, doorY, doorWidth, -Math.PI / 2, 0, false);
  ctx.stroke();
  ctx.setLineDash([]); // reset

  // Door label
  ctx.fillStyle = colors.textMain;
  ctx.font = '10px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('房门 100cm', doorX + 15, doorY - 15);


  // 4C. EXTERNAL BAY WINDOW (飘窗)
  // Located at top length wall (Z = -1.55, so Canvas Y = startY)
  // Middle of the wall (X = -1.15 to 1.15, centered). Length 230, depth outward 67.
  const bayW = 230 * scale;
  const bayD = 67 * scale;
  const bayX = startX + (roomLPx - bayW) / 2; // centered
  const bayY = startY - bayD;

  ctx.fillStyle = theme === 'blueprint' ? 'rgba(0, 180, 216, 0.1)' : 'rgba(133, 193, 233, 0.2)';
  ctx.beginPath();
  ctx.rect(bayX, bayY, bayW, bayD);
  ctx.fill();
  ctx.stroke();

  // Glass panel lines (double line)
  ctx.strokeStyle = colors.window;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(bayX, bayY + 4);
  ctx.lineTo(bayX + bayW, bayY + 4);
  ctx.moveTo(bayX, bayY + 10);
  ctx.lineTo(bayX + bayW, bayY + 10);
  ctx.stroke();

  // Bay window label
  ctx.fillStyle = colors.textMain;
  ctx.font = 'bold 11px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('景观飘窗 (落地玻璃窗)', bayX + bayW / 2, bayY + bayD / 2 - 4);
  ctx.font = '9px monospace';
  ctx.fillStyle = colors.textMuted;
  ctx.fillText('230 × 67 cm', bayX + bayW / 2, bayY + bayD / 2 + 8);


  // 5. Draw Heavy Boundary Wall Outlines (drawn last to overlay correctly)
  ctx.strokeStyle = colors.wall;
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  ctx.beginPath();
  // Start bottom-left
  ctx.moveTo(startX, startY + roomWPx);
  // Up to top-left
  ctx.lineTo(startX, startY);
  // Across to top-right (interrupted by bay window opening)
  ctx.lineTo(bayX, startY);
  // Follow bay window opening walls
  ctx.lineTo(bayX, bayY);
  ctx.lineTo(bayX + bayW, bayY);
  ctx.lineTo(bayX + bayW, startY);
  // To top-right corner
  ctx.lineTo(startX + roomLPx, startY);
  // Down to bottom-right corner
  ctx.lineTo(startX + roomLPx, startY + roomWPx);
  // To door frame start
  ctx.lineTo(doorX + doorWidth, startY + roomWPx);
  // Break for door, draw bottom left segment back to start
  ctx.moveTo(doorX, startY + roomWPx);
  ctx.lineTo(startX, startY + roomWPx);
  ctx.stroke();


  // 6. Draw Dimensional Extension Annotation Lines & Arrows
  if (showDimensions) {
    ctx.strokeStyle = colors.dimLine;
    ctx.fillStyle = colors.dimLine;
    ctx.lineWidth = 1.5;

    const drawArrow = (x1: number, y1: number, x2: number, y2: number, text: string) => {
      // Draw Main Line
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();

      // Draw tick marks
      const angle = Math.atan2(y2 - y1, x2 - x1);
      const tickL = 6;
      ctx.beginPath();
      ctx.moveTo(x1 - Math.sin(angle) * tickL, y1 + Math.cos(angle) * tickL);
      ctx.lineTo(x1 + Math.sin(angle) * tickL, y1 - Math.cos(angle) * tickL);
      ctx.moveTo(x2 - Math.sin(angle) * tickL, y2 + Math.cos(angle) * tickL);
      ctx.lineTo(x2 + Math.sin(angle) * tickL, y2 - Math.cos(angle) * tickL);
      ctx.stroke();

      // Draw Text badge
      const mx = (x1 + x2) / 2;
      const my = (y1 + y2) / 2;
      ctx.save();
      ctx.translate(mx, my);
      // keeps text upright
      if (Math.abs(angle) > Math.PI / 2) {
        ctx.rotate(angle + Math.PI);
      } else {
        ctx.rotate(angle);
      }

      ctx.fillStyle = colors.bg;
      ctx.fillRect(-22, -10, 44, 18);
      ctx.fillStyle = colors.dimLine;
      ctx.font = 'bold 11px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, 0, 0);
      ctx.restore();
    };

    // 6A. Room Length: 330cm (top side outer)
    drawArrow(startX, startY - 45, startX + roomLPx, startY - 45, '330 cm');
    // Extension help lines
    ctx.strokeStyle = 'rgba(231, 76, 60, 0.3)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(startX, startY - 5);
    ctx.lineTo(startX, startY - 50);
    ctx.moveTo(startX + roomLPx, startY - 5);
    ctx.lineTo(startX + roomLPx, startY - 50);
    ctx.stroke();

    // 6B. Room Width: 310cm (left side outer)
    drawArrow(startX - 45, startY + roomWPx, startX - 45, startY, '310 cm');
    ctx.beginPath();
    ctx.moveTo(startX - 5, startY);
    ctx.lineTo(startX - 50, startY);
    ctx.moveTo(startX - 5, startY + roomWPx);
    ctx.lineTo(startX - 50, startY + roomWPx);
    ctx.stroke();

    // 6C. Bay Window outer length: 230cm, offsets 50cm
    drawArrow(bayX, bayY - 20, bayX + bayW, bayY - 20, '230 cm');
    drawArrow(startX, bayY - 20, bayX, bayY - 20, '50 cm');
    drawArrow(bayX + bayW, bayY - 20, startX + roomLPx, bayY - 20, '50 cm');
    // window outward width 67cm
    drawArrow(bayX + bayW + 20, startY, bayX + bayW + 20, bayY, '67 cm');
  }


  // 7. Draw Architectural COMPASS ROSE & SCALE BAR
  const compassX = 800;
  const compassY = 120;
  ctx.strokeStyle = colors.textMain;
  ctx.lineWidth = 1.5;
  ctx.fillStyle = colors.textMain;

  // Outer Circle
  ctx.beginPath();
  ctx.arc(compassX, compassY, 20, 0, Math.PI * 2);
  ctx.stroke();

  // Draw rotated compass markings
  ctx.save();
  ctx.translate(compassX, compassY);
  ctx.rotate(-Math.PI / 6); // Rotate by -30 degrees so North points to top-left, making top (0deg) Northeast by North (NEbN)

  // North arrow pointing North (N)
  ctx.beginPath();
  ctx.moveTo(0, -22);
  ctx.lineTo(-5, 0);
  ctx.lineTo(0, -4);
  ctx.lineTo(5, 0);
  ctx.closePath();
  ctx.fill();

  ctx.restore();

  // Draw labels relative to center (standard upright text is cleaner and easier to read)
  ctx.font = 'bold 9px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  
  // North Label at 30deg top-left
  const nX = compassX + 27 * Math.cos(-Math.PI / 2 - Math.PI / 6);
  const nY = compassY + 27 * Math.sin(-Math.PI / 2 - Math.PI / 6);
  ctx.fillText('N', nX, nY);

  // South Label at 30deg bottom-right
  const sX = compassX + 27 * Math.cos(Math.PI / 2 - Math.PI / 6);
  const sY = compassY + 27 * Math.sin(Math.PI / 2 - Math.PI / 6);
  ctx.fillText('S', sX, sY);

  // West Label at 30deg bottom-left
  const wX = compassX + 27 * Math.cos(Math.PI - Math.PI / 6);
  const wY = compassY + 27 * Math.sin(Math.PI - Math.PI / 6);
  ctx.fillText('W', wX, wY);

  // East Label at 30deg top-right
  const eX = compassX + 27 * Math.cos(-Math.PI / 6);
  const eY = compassY + 27 * Math.sin(-Math.PI / 6);
  ctx.fillText('E', eX, eY);

  // Draw a distinct "NEbN" label straight up (which points straight to the bay window)
  ctx.fillStyle = theme === 'blueprint' ? '#00b4d8' : '#c02929';
  ctx.font = 'bold 10px sans-serif';
  ctx.fillText('东北偏北 (NEbN)', compassX, compassY - 32);
  ctx.fillStyle = colors.textMain;

  // Let's add a small dotted line pointing from the compass straight up to signify the window direction
  ctx.strokeStyle = theme === 'blueprint' ? 'rgba(0, 180, 216, 0.5)' : 'rgba(192, 41, 41, 0.5)';
  ctx.setLineDash([2, 2]);
  ctx.beginPath();
  ctx.moveTo(compassX, compassY - 20);
  ctx.lineTo(compassX, compassY - 45);
  ctx.stroke();
  ctx.setLineDash([]); // Reset

  // Scale Bar (shows 1 meter)
  const scaleBarX = 740;
  const scaleBarY = 820;
  const oneMeterPx = 100 * scale;

  ctx.strokeStyle = colors.textMain;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(scaleBarX, scaleBarY);
  ctx.lineTo(scaleBarX + oneMeterPx, scaleBarY);
  ctx.moveTo(scaleBarX, scaleBarY - 4);
  ctx.lineTo(scaleBarX, scaleBarY + 4);
  ctx.moveTo(scaleBarX + oneMeterPx, scaleBarY - 4);
  ctx.lineTo(scaleBarX + oneMeterPx, scaleBarY + 4);
  ctx.stroke();

  ctx.fillStyle = colors.textMain;
  ctx.font = '10px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('1.0 m (1:30)', scaleBarX + oneMeterPx / 2, scaleBarY - 10);


  // 8. Draw TITLE BLOCK (Architectural Header)
  ctx.fillStyle = theme === 'blueprint' ? '#14213d' : '#f8f9f9';
  ctx.fillRect(50, 770, 400, 90);
  ctx.strokeStyle = colors.wall;
  ctx.lineWidth = 1.5;
  ctx.strokeRect(50, 770, 400, 90);

  // Title Text
  ctx.fillStyle = colors.textMain;
  ctx.font = 'bold 15px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(title, 70, 800);

  // Secondary Text
  ctx.fillStyle = colors.textMuted;
  ctx.font = '11px sans-serif';
  const areaRoom = (3.3 * 3.1).toFixed(2);
  const areaBay = (2.3 * 0.67).toFixed(2);
  const totalArea = (parseFloat(areaRoom) + parseFloat(areaBay)).toFixed(2);
  ctx.fillText(`房型尺寸: 长 3.3m × 宽 3.1m × 高 2.8m`, 70, 824);
  ctx.fillText(`建筑面积: 房间 ${areaRoom}m² + 飘窗 ${areaBay}m² = 总 ${totalArea}m²`, 70, 843);

  return canvas;
}
