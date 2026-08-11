/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { FurnitureItem, RoomConfig, ViewMode, LightingPreset, FloorMaterial } from '../types';

interface RulerTick {
  base: { x: number; y: number };
  tip: { x: number; y: number };
  label: string;
}

interface RoomRuler {
  start: { x: number; y: number };
  end: { x: number; y: number };
  center: { x: number; y: number };
  label: string;
  ticks: RulerTick[];
}

interface Canvas3DProps {
  items: FurnitureItem[];
  selectedItemId: string | null;
  onSelectItem: (id: string | null) => void;
  onUpdateItemPosition: (id: string, x: number, z: number) => void;
  viewMode: ViewMode;
  lightingPreset: LightingPreset;
  wallColor: string;
  floorMaterial: FloorMaterial;
  showGrid: boolean;
  showDimensions: boolean;
  snapToGrid: boolean;
  onUpdateWallDistances: (distances: { left: number; right: number; front: number; back: number } | null) => void;
}

export default function Canvas3D({
  items,
  selectedItemId,
  onSelectItem,
  onUpdateItemPosition,
  viewMode,
  lightingPreset,
  wallColor,
  floorMaterial,
  showGrid,
  showDimensions,
  snapToGrid,
  onUpdateWallDistances,
}: Canvas3DProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  // Keep references to Three.js objects to manipulate them in hooks
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | THREE.OrthographicCamera | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const itemsGroupRef = useRef<THREE.Group | null>(null);

  // Map to find Three.js meshes corresponding to furniture IDs
  const meshMapRef = useRef<Map<string, THREE.Group>>(new Map());

  // Interactive Door state
  const [doorOpen, setDoorOpen] = useState(false);
  const doorOpenRef = useRef(false);
  const doorMeshRef = useRef<THREE.Group | null>(null);

  // Refs for tracking drag state
  const isDraggingRef = useRef<boolean>(false);
  const dragItemIdRef = useRef<string | null>(null);
  const dragPlaneRef = useRef<THREE.Plane>(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0));
  const dragOffsetRef = useRef<THREE.Vector3>(new THREE.Vector3());
  const raycasterRef = useRef<THREE.Raycaster>(new THREE.Raycaster());
  const mouseRef = useRef<THREE.Vector2>(new THREE.Vector2());

  // Lighting references
  const dirLightRef = useRef<THREE.DirectionalLight | null>(null);
  const hemiLightRef = useRef<THREE.HemisphereLight | null>(null);
  const pointLightsRef = useRef<THREE.PointLight[]>([]);

  // Room Dimensions (in meters)
  const roomConfig: RoomConfig = {
    length: 3.3, // X axis
    width: 3.1,  // Z axis
    height: 2.8, // Y axis
    bayWindow: {
      length: 2.3,
      width: 0.67,
      height: 2.8,
    },
    wardrobe: {
      length: 2.3,
      depth: 0.6,
      height: 2.8,
    },
    door: {
      length: 1.0,
      height: 2.72,
    },
  };

  // Label projections (HTML overlays)
  const [labelPositions, setLabelPositions] = useState<{
    left: { x: number; y: number; val: number } | null;
    right: { x: number; y: number; val: number } | null;
    front: { x: number; y: number; val: number } | null;
    back: { x: number; y: number; val: number } | null;
    selectedCenter: { x: number; y: number; w: number; d: number; h: number } | null;
  }>({
    left: null,
    right: null,
    front: null,
    back: null,
    selectedCenter: null,
  });

  // Room dimension rulers state (system scale rulers)
  const [roomRulers, setRoomRulers] = useState<{
    front: RoomRuler | null;
    left: RoomRuler | null;
    back: RoomRuler | null;
    right: RoomRuler | null;
    height: RoomRuler | null;
  }>({
    front: null,
    left: null,
    back: null,
    right: null,
    height: null,
  });

  // Create procedural textures
  const createFloorTexture = (material: FloorMaterial) => {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d')!;

    if (material === 'oak' || material === 'walnut') {
      const isOak = material === 'oak';
      const baseColor = isOak ? '#e2c499' : '#4d3319';
      const lineStr = isOak ? '#cda570' : '#33200f';
      const grainStr = isOak ? 'rgba(170, 130, 80, 0.15)' : 'rgba(30, 20, 10, 0.2)';

      ctx.fillStyle = baseColor;
      ctx.fillRect(0, 0, 512, 512);

      // Draw wood planks
      ctx.strokeStyle = lineStr;
      ctx.lineWidth = 2;
      const plankWidth = 64;
      for (let i = 0; i <= 512; i += plankWidth) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i, 512);
        ctx.stroke();

        // Joint marks
        const shift = (i / plankWidth) % 2 === 0 ? 0 : 64;
        ctx.strokeStyle = lineStr;
        for (let j = shift; j < 512; j += 128) {
          ctx.beginPath();
          ctx.moveTo(i, j);
          ctx.lineTo(i + plankWidth, j);
          ctx.stroke();
        }
      }

      // Procedural grain lines
      ctx.strokeStyle = grainStr;
      ctx.lineWidth = 1;
      for (let g = 0; g < 30; g++) {
        const x = Math.random() * 512;
        const y = Math.random() * 512;
        const length = 40 + Math.random() * 80;
        ctx.beginPath();
        ctx.ellipse(x, y, 4 + Math.random() * 4, length, Math.random() * 0.1, 0, Math.PI * 2);
        ctx.stroke();
      }
    } else if (material === 'carpet') {
      // Warm light cozy carpet
      ctx.fillStyle = '#eae5d9';
      ctx.fillRect(0, 0, 512, 512);

      // Carpet noise
      ctx.fillStyle = 'rgba(0, 0, 0, 0.03)';
      for (let i = 0; i < 4000; i++) {
        const x = Math.random() * 512;
        const y = Math.random() * 512;
        ctx.fillRect(x, y, 1.5, 1.5);
      }
      ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
      for (let i = 0; i < 4000; i++) {
        const x = Math.random() * 512;
        const y = Math.random() * 512;
        ctx.fillRect(x, y, 1.5, 1.5);
      }
    } else {
      // Concrete
      ctx.fillStyle = '#b0b5bc';
      ctx.fillRect(0, 0, 512, 512);

      // Concrete pattern / industrial grunge
      ctx.fillStyle = 'rgba(0, 0, 0, 0.05)';
      for (let i = 0; i < 2000; i++) {
        const x = Math.random() * 512;
        const y = Math.random() * 512;
        ctx.fillRect(x, y, 2, 2);
      }
      for (let i = 0; i < 5; i++) {
        const x = Math.random() * 400;
        const y = Math.random() * 400;
        ctx.fillStyle = 'rgba(0, 0, 0, 0.02)';
        ctx.beginPath();
        ctx.arc(x, y, 30 + Math.random() * 60, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    const texture = new THREE.CanvasTexture(canvas);
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(3, 3);
    return texture;
  };

  // Procedural furniture building helper
  const createFurnitureMesh = (item: FurnitureItem): THREE.Group => {
    const group = new THREE.Group();
    group.name = `furniture-${item.id}`;
    group.userData = { id: item.id, type: item.type };

    const w = item.width;
    const d = item.depth;
    const h = item.height;

    // Standard materials
    const mainMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(item.color),
      roughness: item.materialType === 'metal' ? 0.2 : 0.7,
      metalness: item.materialType === 'metal' ? 0.8 : 0.1,
    });

    const woodDarkMat = new THREE.MeshStandardMaterial({ color: 0x3d2b1f, roughness: 0.8 });
    const woodLightMat = new THREE.MeshStandardMaterial({ color: 0xaf8f6f, roughness: 0.75 });
    const fabricMat = new THREE.MeshStandardMaterial({ color: 0xe3dec3, roughness: 0.9 });
    const whiteMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85 });
    const pillowMat = new THREE.MeshStandardMaterial({ color: 0xd8d3c5, roughness: 0.9 });
    const blanketMat = new THREE.MeshStandardMaterial({ color: 0x4a6b82, roughness: 0.95 }); // Slate blue blanket
    const metalBlackMat = new THREE.MeshStandardMaterial({ color: 0x1a1a1a, metalness: 0.8, roughness: 0.2 });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xd4af37, metalness: 0.9, roughness: 0.1 });
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.3,
      roughness: 0.1,
      metalness: 0.1,
      transmission: 0.9,
      ior: 1.5,
    });

    switch (item.type) {
      case 'bed':
      case 'bed_150_200': {
        // Bed base
        const baseH = h * 0.35;
        const baseGeo = new THREE.BoxGeometry(w, baseH, d);
        const baseMesh = new THREE.Mesh(baseGeo, woodDarkMat);
        baseMesh.position.y = baseH / 2;
        baseMesh.castShadow = true;
        baseMesh.receiveShadow = true;
        group.add(baseMesh);

        // Headboard (back of bed, at -d/2)
        const headW = w;
        const headD = 0.08;
        const headH = h;
        const headGeo = new THREE.BoxGeometry(headW, headH, headD);
        const headMesh = new THREE.Mesh(headGeo, woodDarkMat);
        headMesh.position.set(0, headH / 2, -d / 2 + headD / 2);
        headMesh.castShadow = true;
        group.add(headMesh);

        // Mattress
        const matW = w * 0.95;
        const matD = d * 0.95;
        const matH = h * 0.35;
        const matGeo = new THREE.BoxGeometry(matW, matH, matD);
        const matMesh = new THREE.Mesh(matGeo, fabricMat);
        matMesh.position.set(0, baseH + matH / 2, 0.02);
        matMesh.castShadow = true;
        matMesh.receiveShadow = true;
        group.add(matMesh);

        // Pillows (placed at -d/2 side)
        const pilW = w * 0.35;
        const pilD = d * 0.18;
        const pilH = 0.08;
        const pilGeo = new THREE.BoxGeometry(pilW, pilH, pilD);

        const pillow1 = new THREE.Mesh(pilGeo, pillowMat);
        pillow1.position.set(-w * 0.22, baseH + matH + pilH / 2, -d / 2 + headD + pilD);
        pillow1.rotation.x = -Math.PI / 18; // slight tilt
        pillow1.castShadow = true;
        group.add(pillow1);

        const pillow2 = new THREE.Mesh(pilGeo, pillowMat);
        pillow2.position.set(w * 0.22, baseH + matH + pilH / 2, -d / 2 + headD + pilD);
        pillow2.rotation.x = -Math.PI / 18;
        pillow2.castShadow = true;
        group.add(pillow2);

        // Blanket (placed at d/2 side)
        const blkW = w * 0.96;
        const blkD = d * 0.55;
        const blkH = 0.02;
        const blkGeo = new THREE.BoxGeometry(blkW, blkH, blkD);
        const blanket = new THREE.Mesh(blkGeo, blanketMat);
        blanket.position.set(0, baseH + matH + blkH / 2, d / 2 - blkD / 2 - 0.02);
        blanket.castShadow = true;
        group.add(blanket);
        break;
      }

      case 'single_bed': {
        // Bed base
        const baseH = h * 0.35;
        const baseGeo = new THREE.BoxGeometry(w, baseH, d);
        const baseMesh = new THREE.Mesh(baseGeo, woodDarkMat);
        baseMesh.position.y = baseH / 2;
        baseMesh.castShadow = true;
        baseMesh.receiveShadow = true;
        group.add(baseMesh);

        // Headboard (back of bed, at -d/2)
        const headW = w;
        const headD = 0.08;
        const headH = h;
        const headGeo = new THREE.BoxGeometry(headW, headH, headD);
        const headMesh = new THREE.Mesh(headGeo, woodDarkMat);
        headMesh.position.set(0, headH / 2, -d / 2 + headD / 2);
        headMesh.castShadow = true;
        group.add(headMesh);

        // Mattress
        const matW = w * 0.95;
        const matD = d * 0.95;
        const matH = h * 0.35;
        const matGeo = new THREE.BoxGeometry(matW, matH, matD);
        const matMesh = new THREE.Mesh(matGeo, fabricMat);
        matMesh.position.set(0, baseH + matH / 2, 0.02);
        matMesh.castShadow = true;
        matMesh.receiveShadow = true;
        group.add(matMesh);

        // One pillow (placed at -d/2 side, centered)
        const pilW = w * 0.65;
        const pilD = d * 0.18;
        const pilH = 0.08;
        const pilGeo = new THREE.BoxGeometry(pilW, pilH, pilD);

        const pillow = new THREE.Mesh(pilGeo, pillowMat);
        pillow.position.set(0, baseH + matH + pilH / 2, -d / 2 + headD + pilD);
        pillow.rotation.x = -Math.PI / 18; // slight tilt
        pillow.castShadow = true;
        group.add(pillow);

        // Blanket (placed at d/2 side)
        const blkW = w * 0.96;
        const blkD = d * 0.55;
        const blkH = 0.02;
        const blkGeo = new THREE.BoxGeometry(blkW, blkH, blkD);
        const blanket = new THREE.Mesh(blkGeo, blanketMat);
        blanket.position.set(0, baseH + matH + blkH / 2, d / 2 - blkD / 2 - 0.02);
        blanket.castShadow = true;
        group.add(blanket);
        break;
      }

      case 'children_wood_bed':
      case 'children_wood_bed_135_200':
      case 'children_wood_bed_120_200':
      case 'children_wood_bed_120_180':
      case 'princess_kids_bed_135':
      case 'princess_kids_bed_150': {
        // Bed base frame height: 0.35m (350mm), floor clearance (legs): 0.21m (210mm), rail height: 0.14m
        const legH = 0.21;
        const railH = 0.14;

        // Wood Material for the bed frame and posts (warm natural oak/pine)
        const bedWoodMat = mainMat; // uses item.color or default #dfb185

        // Soft beige/cream upholstery fabric for the tufted arched headboard cushion
        const creamFabricMat = new THREE.MeshStandardMaterial({
          color: 0xf3efe6, // warm soft cream matching product photo
          roughness: 0.88,
          metalness: 0.05,
        });

        // Turned wooden finial balls matching the bed wood
        const woodFinialMat = bedWoodMat;

        // 1. Four corner posts
        const postD = 0.055; // Post thickness
        const headPostH = Math.min(h * 0.72, 1.05); // Posts end below peak arch
        const footPostH = 0.45; // Footboard posts: 45cm

        // Headboard Left Post
        const postGeoHead = new THREE.CylinderGeometry(postD / 2, postD / 2, headPostH, 16);
        const postHL = new THREE.Mesh(postGeoHead, bedWoodMat);
        postHL.position.set(-w / 2 + postD / 2, headPostH / 2, -d / 2 + postD / 2);
        postHL.castShadow = true;
        group.add(postHL);

        // Headboard Right Post
        const postHR = new THREE.Mesh(postGeoHead, bedWoodMat);
        postHR.position.set(w / 2 - postD / 2, headPostH / 2, -d / 2 + postD / 2);
        postHR.castShadow = true;
        group.add(postHR);

        // Cute neck collars and turned wooden finial ball knobs on top of headboard posts
        const collarGeo = new THREE.CylinderGeometry(postD * 0.45, postD * 0.45, 0.035, 16);
        
        // Left headboard post finial
        const collarHL = new THREE.Mesh(collarGeo, bedWoodMat);
        collarHL.position.set(-w / 2 + postD / 2, headPostH + 0.0175, -d / 2 + postD / 2);
        collarHL.castShadow = true;
        group.add(collarHL);

        const finialR = postD * 0.72; // ~4.0cm radius knob
        const finialGeo = new THREE.SphereGeometry(finialR, 20, 20);
        const finialHL = new THREE.Mesh(finialGeo, woodFinialMat);
        finialHL.position.set(-w / 2 + postD / 2, headPostH + 0.035 + finialR, -d / 2 + postD / 2);
        finialHL.castShadow = true;
        group.add(finialHL);

        // Right headboard post finial
        const collarHR = new THREE.Mesh(collarGeo, bedWoodMat);
        collarHR.position.set(w / 2 - postD / 2, headPostH + 0.0175, -d / 2 + postD / 2);
        collarHR.castShadow = true;
        group.add(collarHR);

        const finialHR = new THREE.Mesh(finialGeo, woodFinialMat);
        finialHR.position.set(w / 2 - postD / 2, headPostH + 0.035 + finialR, -d / 2 + postD / 2);
        finialHR.castShadow = true;
        group.add(finialHR);

        // Footboard Left Post (shorter)
        const postGeoFoot = new THREE.CylinderGeometry(postD / 2, postD / 2, footPostH, 16);
        const postFL = new THREE.Mesh(postGeoFoot, bedWoodMat);
        postFL.position.set(-w / 2 + postD / 2, footPostH / 2, d / 2 - postD / 2);
        postFL.castShadow = true;
        group.add(postFL);

        // Footboard Right Post
        const postFR = new THREE.Mesh(postGeoFoot, bedWoodMat);
        postFR.position.set(w / 2 - postD / 2, footPostH / 2, d / 2 - postD / 2);
        postFR.castShadow = true;
        group.add(postFR);

        // Smaller collar and red balls for footboard posts
        const collarFootGeo = new THREE.CylinderGeometry(postD * 0.4, postD * 0.4, 0.025, 16);
        
        // Left footboard post finial
        const collarFL = new THREE.Mesh(collarFootGeo, bedWoodMat);
        collarFL.position.set(-w / 2 + postD / 2, footPostH + 0.0125, d / 2 - postD / 2);
        collarFL.castShadow = true;
        group.add(collarFL);

        const finialFootR = postD * 0.6;
        const finialFootGeo = new THREE.SphereGeometry(finialFootR, 16, 16);
        const finialFL = new THREE.Mesh(finialFootGeo, woodFinialMat);
        finialFL.position.set(-w / 2 + postD / 2, footPostH + 0.025 + finialFootR, d / 2 - postD / 2);
        finialFL.castShadow = true;
        group.add(finialFL);

        // Right footboard post finial
        const collarFR = new THREE.Mesh(collarFootGeo, bedWoodMat);
        collarFR.position.set(w / 2 - postD / 2, footPostH + 0.0125, d / 2 - postD / 2);
        collarFR.castShadow = true;
        group.add(collarFR);

        const finialFR = new THREE.Mesh(finialFootGeo, woodFinialMat);
        finialFR.position.set(w / 2 - postD / 2, footPostH + 0.025 + finialFootR, d / 2 - postD / 2);
        finialFR.castShadow = true;
        group.add(finialFR);

        // 2. Side rails (Y from legH (0.21m) to legH + railH (0.37m))
        const railT = 0.03; // thickness
        const sideRailGeo = new THREE.BoxGeometry(railT, railH, d - postD * 2);
        
        // Left rail
        const railL = new THREE.Mesh(sideRailGeo, bedWoodMat);
        railL.position.set(-w / 2 + railT / 2 + 0.005, legH + railH / 2, 0);
        railL.castShadow = true;
        group.add(railL);

        // Right rail
        const railR = new THREE.Mesh(sideRailGeo, bedWoodMat);
        railR.position.set(w / 2 - railT / 2 - 0.005, legH + railH / 2, 0);
        railR.castShadow = true;
        group.add(railR);

        // Footboard Panel with a gentle low arch curve at the top edge
        const footPanelH = 0.18;
        const footPanelW = w - postD * 2;
        const footPanelShape = new THREE.Shape();
        footPanelShape.moveTo(-footPanelW / 2, 0);
        footPanelShape.lineTo(-footPanelW / 2, footPanelH - 0.02);
        footPanelShape.quadraticCurveTo(0, footPanelH + 0.02, footPanelW / 2, footPanelH - 0.02);
        footPanelShape.lineTo(footPanelW / 2, 0);
        footPanelShape.closePath();

        const footPanelExtSettings = {
          depth: railT,
          bevelEnabled: true,
          bevelThickness: 0.005,
          bevelSize: 0.005,
          bevelSegments: 3,
        };
        const footPanelGeo = new THREE.ExtrudeGeometry(footPanelShape, footPanelExtSettings);
        const footPanel = new THREE.Mesh(footPanelGeo, bedWoodMat);
        // Position it between footboard legs
        footPanel.position.set(0, legH, d / 2 - postD / 2 - railT / 2);
        footPanel.castShadow = true;
        group.add(footPanel);

        // 3. Headboard Panels (Exquisite Double-Stepped Arched Solid Wood Frame + Forest Green Velvet Cushion)
        const headPanelW = w - postD * 2;
        const headBaseY = 0.35; // Headboard starts at 35cm from floor, slightly below mattress level
        const headMaxH = h - headBaseY; // central peak arch height relative to base (approx 1.00m - 0.35m = 0.65m)

        // Function to generate the double-stepped arch shape
        const createDoubleArchedShape = (W: number, H: number, inset: number) => {
          const shape = new THREE.Shape();
          const iw = W - inset * 2;
          const ihMax = H - inset; // peak of central arch
          const ihSide = 0.28 - inset; // height of side lobes (corresponds to approx 0.63m floor height)
          const stepX = iw * 0.14; // transition width for the shoulders on each side

          shape.moveTo(-iw / 2, 0);
          shape.lineTo(-iw / 2, ihSide - 0.04);
          
          // Left side lobe top curve
          shape.quadraticCurveTo(-iw / 2, ihSide, -iw / 2 + stepX / 2, ihSide);
          shape.lineTo(-iw / 2 + stepX - 0.015, ihSide);
          
          // S-curve transitional shoulder stepping up
          shape.quadraticCurveTo(-iw / 2 + stepX, ihSide, -iw / 2 + stepX, ihSide + 0.04);
          shape.lineTo(-iw / 2 + stepX, ihSide + 0.06);
          shape.quadraticCurveTo(-iw / 2 + stepX, ihSide + 0.10, -iw / 2 + stepX + 0.04, ihSide + 0.10);
          
          // Main central arch curving smoothly to the center peak ihMax
          shape.quadraticCurveTo(0, ihMax + 0.07, iw / 2 - stepX - 0.04, ihSide + 0.10);
          
          // Right shoulder stepping down
          shape.quadraticCurveTo(iw / 2 - stepX, ihSide + 0.10, iw / 2 - stepX, ihSide + 0.06);
          shape.lineTo(iw / 2 - stepX, ihSide + 0.04);
          shape.quadraticCurveTo(iw / 2 - stepX, ihSide, iw / 2 - stepX + 0.015, ihSide);
          
          shape.lineTo(iw / 2 - stepX / 2, ihSide);
          shape.quadraticCurveTo(iw / 2, ihSide, iw / 2, ihSide - 0.04);
          
          shape.lineTo(iw / 2, 0);
          shape.closePath();
          return shape;
        };

        const headboardGroup = new THREE.Group();
        // Position group at floor-level center but along the back wall
        headboardGroup.position.set(0, headBaseY, -d / 2 + postD / 2);

        // A. Solid wood back plate with the perfect double-stepped shape
        const woodBackShape = createDoubleArchedShape(headPanelW, headMaxH, 0);
        const woodBackExtSettings = {
          depth: 0.025,
          bevelEnabled: true,
          bevelThickness: 0.005,
          bevelSize: 0.005,
          bevelSegments: 3,
        };
        const woodBackGeo = new THREE.ExtrudeGeometry(woodBackShape, woodBackExtSettings);
        const headBack = new THREE.Mesh(woodBackGeo, bedWoodMat);
        headBack.position.set(0, 0, -0.01);
        headBack.castShadow = true;
        headboardGroup.add(headBack);

        // B. Velvet Cushion Padding (nestled perfectly inside with a gorgeous wood framing border)
        const cushionInset = 0.024; // beautiful wood border all around the contour
        const cushionShape = createDoubleArchedShape(headPanelW, headMaxH, cushionInset);
        const cushionExtSettings = {
          depth: 0.025,
          bevelEnabled: true,
          bevelThickness: 0.01,
          bevelSize: 0.01,
          bevelSegments: 3,
        };
        const cushionGeo = new THREE.ExtrudeGeometry(cushionShape, cushionExtSettings);
        const cushion = new THREE.Mesh(cushionGeo, creamFabricMat);
        // Shift forward so the padded soft cushion pops out elegantly
        cushion.position.set(0, cushionInset, 0.012);
        cushion.castShadow = true;
        headboardGroup.add(cushion);

        // C. Secondary inner upholstery tier / stitch trim line
        const innerInset = cushionInset + 0.032;
        const innerShape = createDoubleArchedShape(headPanelW, headMaxH, innerInset);
        const innerExtSettings = {
          depth: 0.006,
          bevelEnabled: true,
          bevelThickness: 0.003,
          bevelSize: 0.003,
          bevelSegments: 2,
        };
        const innerGeo = new THREE.ExtrudeGeometry(innerShape, innerExtSettings);
        const innerCushion = new THREE.Mesh(innerGeo, new THREE.MeshStandardMaterial({
          color: 0xe5ded3, // warm soft cream inner cushion shade
          roughness: 0.9,
        }));
        innerCushion.position.set(0, innerInset, 0.035);
        headboardGroup.add(innerCushion);

        group.add(headboardGroup);

        // 4. Mattress (resting on slats, recessed inside rails)
        const slatY = legH + 0.04; // height of support slats
        const mattressW = w - 0.08;
        const mattressD = d - postD - 0.08;
        const mattressH = 0.18; // comfy mattress height
        const matMeshGeo = new THREE.BoxGeometry(mattressW, mattressH, mattressD);
        const mattress = new THREE.Mesh(matMeshGeo, fabricMat);
        // Sits on top of slats
        mattress.position.set(0, slatY + mattressH / 2, 0.02);
        mattress.castShadow = true;
        mattress.receiveShadow = true;
        group.add(mattress);

        // 5. Two comfy pillows with subtle tilt
        const pillowW = mattressW * 0.42;
        const pillowD = mattressD * 0.17;
        const pillowH = 0.08;
        const pillowGeo = new THREE.BoxGeometry(pillowW, pillowH, pillowD);

        // Left pillow
        const pillowL = new THREE.Mesh(pillowGeo, pillowMat);
        pillowL.position.set(-mattressW * 0.23, slatY + mattressH + pillowH / 2 - 0.01, -mattressD / 2 + pillowD / 2 + 0.08);
        pillowL.rotation.x = -Math.PI / 18;
        pillowL.castShadow = true;
        group.add(pillowL);

        // Right pillow
        const pillowR = new THREE.Mesh(pillowGeo, pillowMat);
        pillowR.position.set(mattressW * 0.23, slatY + mattressH + pillowH / 2 - 0.01, -mattressD / 2 + pillowD / 2 + 0.08);
        pillowR.rotation.x = -Math.PI / 18;
        pillowR.castShadow = true;
        group.add(pillowR);

        // Coordinated cozy blanket at the bottom
        const blkW = mattressW * 1.02; // hangs slightly over edges
        const blkD = mattressD * 0.56;
        const blkH = 0.035;
        const blkGeo = new THREE.BoxGeometry(blkW, blkH, blkD);
        
        // Sage green blanket to coordinate beautifully
        const quiltMat = new THREE.MeshStandardMaterial({
          color: 0x5d7c68,
          roughness: 0.95,
        });
        const blanketMesh = new THREE.Mesh(blkGeo, quiltMat);
        blanketMesh.position.set(0, slatY + mattressH + blkH / 2, mattressD / 2 - blkD / 2 - 0.04);
        blanketMesh.castShadow = true;
        group.add(blanketMesh);

        break;
      }

      case 'corner_bookcase': {
        // Backing plates
        // Z back plate (along the back wall of the corner)
        const backZGeo = new THREE.BoxGeometry(w, h, 0.015);
        const backZ = new THREE.Mesh(backZGeo, mainMat);
        backZ.position.set(0, h / 2, -d / 2 + 0.0075);
        backZ.castShadow = true;
        backZ.receiveShadow = true;
        group.add(backZ);

        // X back plate (along the left wall of the corner, perpendicular)
        const backXGeo = new THREE.BoxGeometry(0.015, h, d - 0.015);
        const backX = new THREE.Mesh(backXGeo, mainMat);
        backX.position.set(-w / 2 + 0.0075, h / 2, 0.0075);
        backX.castShadow = true;
        backX.receiveShadow = true;
        group.add(backX);

        // Multi-tier L-shaped shelves
        const numShelves = 6;
        const shelfThickness = 0.025;
        const shelfInterval = (h - shelfThickness) / (numShelves - 1);

        const bookMat1 = new THREE.MeshStandardMaterial({ color: 0xb03a2e, roughness: 0.8 }); // red
        const bookMat2 = new THREE.MeshStandardMaterial({ color: 0x1f618d, roughness: 0.8 }); // blue
        const bookMat3 = new THREE.MeshStandardMaterial({ color: 0x1e8449, roughness: 0.8 }); // green

        for (let i = 0; i < numShelves; i++) {
          const shelfY = i * shelfInterval + shelfThickness / 2;

          // Piece 1: Back-spanning rectangle
          const part1W = w;
          const part1D = d * 0.35;
          const part1Geo = new THREE.BoxGeometry(part1W, shelfThickness, part1D);
          const part1 = new THREE.Mesh(part1Geo, mainMat);
          part1.position.set(0, shelfY, -d / 2 + part1D / 2);
          part1.castShadow = true;
          part1.receiveShadow = true;
          group.add(part1);

          // Piece 2: Left-spanning rectangle completing the L-shape
          const part2W = w * 0.35;
          const part2D = d * 0.65;
          const part2Geo = new THREE.BoxGeometry(part2W, shelfThickness, part2D);
          const part2 = new THREE.Mesh(part2Geo, mainMat);
          part2.position.set(-w / 2 + part2W / 2, shelfY, d / 2 - part2D / 2);
          part2.castShadow = true;
          part2.receiveShadow = true;
          group.add(part2);

          // Add support dividers between shelves (staggered compartments like the image)
          if (i < numShelves - 1) {
            const compartmentH = shelfInterval - shelfThickness;
            const dividerY = shelfY + shelfThickness / 2 + compartmentH / 2;

            if (i % 2 === 0) {
              // Front-left outer vertical divider
              const divW = w * 0.35;
              const divD = 0.02;
              const divGeo = new THREE.BoxGeometry(divW, compartmentH, divD);
              const div = new THREE.Mesh(divGeo, mainMat);
              div.position.set(-w / 2 + divW / 2, dividerY, d / 2 - divD / 2);
              div.castShadow = true;
              div.receiveShadow = true;
              group.add(div);
            } else {
              // Front-right outer vertical divider
              const divW = 0.02;
              const divD = d * 0.35;
              const divGeo = new THREE.BoxGeometry(divW, compartmentH, divD);
              const div = new THREE.Mesh(divGeo, mainMat);
              div.position.set(w / 2 - divW / 2, dividerY, -d / 2 + divD / 2);
              div.castShadow = true;
              div.receiveShadow = true;
              group.add(div);
            }
          }

          // Dynamic procedural content inside each shelf compartment
          if (i === 0) {
            // Shelf 0 (Bottom): A elegant white storage box with "02" style label
            const boxW = w * 0.5;
            const boxD = d * 0.5;
            const boxH = shelfInterval * 0.65;
            const sBoxGeo = new THREE.BoxGeometry(boxW, boxH, boxD);
            const sBox = new THREE.Mesh(sBoxGeo, whiteMat);
            sBox.position.set(w / 2 - boxW / 2 - 0.04, shelfY + shelfThickness / 2 + boxH / 2, d / 2 - boxD / 2 - 0.04);
            sBox.castShadow = true;
            sBox.receiveShadow = true;
            group.add(sBox);

            // Front plate label plate simulating text
            const plateW = boxW * 0.4;
            const plateH = boxH * 0.3;
            const textPlateGeo = new THREE.PlaneGeometry(plateW, plateH);
            const textPlateMat = new THREE.MeshBasicMaterial({ color: 0x333333 });
            const textPlate = new THREE.Mesh(textPlateGeo, textPlateMat);
            textPlate.position.set(w / 2 - boxW / 2 - 0.04, shelfY + shelfThickness / 2 + boxH / 2, d / 2 - 0.035);
            group.add(textPlate);
          } else if (i === 1) {
            // Shelf 1: Stack of horizontal books in back-left
            for (let b = 0; b < 3; b++) {
              const bkW = 0.18;
              const bkD = 0.14;
              const bkH = 0.024;
              const bkGeo = new THREE.BoxGeometry(bkW, bkH, bkD);
              const bk = new THREE.Mesh(bkGeo, b === 0 ? bookMat1 : b === 1 ? bookMat2 : bookMat3);
              bk.position.set(-w / 2 + bkW / 2 + 0.04, shelfY + shelfThickness / 2 + bkH / 2 + b * (bkH + 0.002), -d / 2 + bkD / 2 + 0.04);
              bk.castShadow = true;
              bk.receiveShadow = true;
              group.add(bk);
            }
          } else if (i === 2) {
            // Shelf 2: Pear/gourd decorative golden vase in center L-curve
            const baseSphereGeo = new THREE.SphereGeometry(0.045, 16, 16);
            const baseSphere = new THREE.Mesh(baseSphereGeo, goldMat);
            baseSphere.position.set(-w / 2 + 0.18, shelfY + shelfThickness / 2 + 0.045, -d / 2 + 0.18);
            baseSphere.castShadow = true;
            group.add(baseSphere);

            const topSphereGeo = new THREE.SphereGeometry(0.028, 16, 16);
            const topSphere = new THREE.Mesh(topSphereGeo, goldMat);
            topSphere.position.set(-w / 2 + 0.18, shelfY + shelfThickness / 2 + 0.095, -d / 2 + 0.18);
            topSphere.castShadow = true;
            group.add(topSphere);
          } else if (i === 3) {
            // Shelf 3: Row of vertical standing books on left shelf arm
            for (let b = 0; b < 5; b++) {
              const bkH = 0.16;
              const bkD = 0.11;
              const bkW = 0.024;
              const bkGeo = new THREE.BoxGeometry(bkW, bkH, bkD);
              const bk = new THREE.Mesh(bkGeo, b % 3 === 0 ? bookMat1 : b % 3 === 1 ? bookMat2 : bookMat3);
              bk.position.set(-w / 2 + bkW / 2 + 0.04 + b * 0.028, shelfY + shelfThickness / 2 + bkH / 2, -d / 2 + bkD / 2 + 0.03);
              bk.rotation.z = -0.06; // elegant lean
              bk.castShadow = true;
              bk.receiveShadow = true;
              group.add(bk);
            }
          } else if (i === 4) {
            // Shelf 4: More vertical books on the right back corner
            for (let b = 0; b < 4; b++) {
              const bkH = 0.15;
              const bkD = 0.11;
              const bkW = 0.024;
              const bkGeo = new THREE.BoxGeometry(bkW, bkH, bkD);
              const bk = new THREE.Mesh(bkGeo, b % 2 === 0 ? bookMat3 : bookMat2);
              bk.position.set(w / 2 - bkW / 2 - 0.04 - b * 0.028, shelfY + shelfThickness / 2 + bkH / 2, -d / 2 + bkD / 2 + 0.03);
              bk.castShadow = true;
              bk.receiveShadow = true;
              group.add(bk);
            }
          } else if (i === 5) {
            // Shelf 5 (Top): Small potted green plant & digital clock unit
            const potH = 0.07;
            const potR = 0.045;
            const potGeo = new THREE.CylinderGeometry(potR, potR * 0.8, potH, 12);
            const pot = new THREE.Mesh(potGeo, whiteMat);
            pot.position.set(w / 2 - 0.12, shelfY + shelfThickness / 2 + potH / 2, -d / 2 + 0.12);
            pot.castShadow = true;
            group.add(pot);

            // Plant leaves cascading out
            const leafMat = new THREE.MeshStandardMaterial({ color: 0x1e8449, roughness: 0.9 });
            const leafGeo = new THREE.SphereGeometry(0.03, 8, 8);
            leafGeo.scale(1.3, 0.4, 0.8);
            for (let lf = 0; lf < 5; lf++) {
              const leaf = new THREE.Mesh(leafGeo, leafMat);
              leaf.position.set(
                w / 2 - 0.12 + (Math.random() - 0.5) * 0.02,
                shelfY + shelfThickness / 2 + potH + 0.005,
                -d / 2 + 0.12 + (Math.random() - 0.5) * 0.02
              );
              leaf.rotation.y = lf * (Math.PI / 2.5);
              leaf.rotation.x = 0.25;
              leaf.castShadow = true;
              group.add(leaf);
            }
          }
        }
        break;
      }

      case 'corner_bookshelf': {
        // Children Corner Right-Angle Bookshelf (儿童墙角直角书架)
        // Total Height: h (1.90m), Total Width/Depth: w, d (0.58m x 0.58m)
        // Material is warm natural wood (mainMat)
        const woodMat = mainMat;
        const panelThick = 0.018; // 1.8cm panels

        // Colors for books and accents
        const bookMats = [
          new THREE.MeshStandardMaterial({ color: 0xc39bd3, roughness: 0.85 }), // lavender
          new THREE.MeshStandardMaterial({ color: 0xf8c471, roughness: 0.85 }), // pastel orange/yellow
          new THREE.MeshStandardMaterial({ color: 0x7fb3d5, roughness: 0.85 }), // sky blue
          new THREE.MeshStandardMaterial({ color: 0x76d7c4, roughness: 0.85 }), // pastel mint
          new THREE.MeshStandardMaterial({ color: 0xf1948a, roughness: 0.85 }), // rose pink
        ];

        // 1. Backing walls (forming the back corner against the walls)
        // Z-aligned backboard (facing room)
        const backZGeo = new THREE.BoxGeometry(w, h, panelThick);
        const backZ = new THREE.Mesh(backZGeo, woodMat);
        backZ.position.set(0, h / 2, -d / 2 + panelThick / 2);
        backZ.castShadow = true;
        backZ.receiveShadow = true;
        group.add(backZ);

        // X-aligned backboard (perpendicular)
        const backXGeo = new THREE.BoxGeometry(panelThick, h, d - panelThick);
        const backX = new THREE.Mesh(backXGeo, woodMat);
        backX.position.set(-w / 2 + panelThick / 2, h / 2, panelThick / 2);
        backX.castShadow = true;
        backX.receiveShadow = true;
        group.add(backX);

        // 2. Base Kickboard (3cm high, inset slightly or flush)
        const baseH = 0.03;
        const baseGeo1 = new THREE.BoxGeometry(w - 0.01, baseH, 0.25 - 0.01);
        const basePart1 = new THREE.Mesh(baseGeo1, woodMat);
        basePart1.position.set(0.005, baseH / 2, -d / 2 + 0.125);
        basePart1.castShadow = true;
        group.add(basePart1);

        const baseGeo2 = new THREE.BoxGeometry(0.25 - 0.01, baseH, d - 0.25 - 0.01);
        const basePart2 = new THREE.Mesh(baseGeo2, woodMat);
        basePart2.position.set(-w / 2 + 0.125, baseH / 2, d / 2 - 0.125 - 0.10);
        basePart2.castShadow = true;
        group.add(basePart2);

        // 3. Multi-tier L-shaped Shelf levels (6 horizontal plates total)
        // Levels: Bottom plate (0.03m), and 5 shelf divisions spaced by 0.35m inner height + 0.02m plate thickness.
        const numTiers = 5;
        const plateH = 0.02; // 2cm thickness
        const tierInnerH = 0.35; // 35cm interior height
        const step = tierInnerH + plateH; // 0.37m interval

        for (let i = 0; i <= numTiers; i++) {
          const plateY = baseH + i * step + plateH / 2;

          // Build L-shaped plate using 2 pieces to ensure solid geometric form
          // Piece 1: back-right board (width = w, depth = 0.25)
          const p1W = w;
          const p1D = 0.25;
          const plate1Geo = new THREE.BoxGeometry(p1W, plateH, p1D);
          const plate1 = new THREE.Mesh(plate1Geo, woodMat);
          plate1.position.set(0, plateY, -d / 2 + p1D / 2);
          plate1.castShadow = true;
          plate1.receiveShadow = true;
          group.add(plate1);

          // Piece 2: front-left board (width = 0.25, depth = d - 0.25)
          const p2W = 0.25;
          const p2D = d - 0.25;
          const plate2Geo = new THREE.BoxGeometry(p2W, plateH, p2D);
          const plate2 = new THREE.Mesh(plate2Geo, woodMat);
          plate2.position.set(-w / 2 + p2W / 2, plateY, d / 2 - p2D / 2);
          plate2.castShadow = true;
          plate2.receiveShadow = true;
          group.add(plate2);
        }

        // 4. Compartments with Alternating Solid Wood Doors/Covers & Beautiful Accessories
        for (let t = 0; t < numTiers; t++) {
          const tierBotY = baseH + plateH + t * step;
          const tierMidY = tierBotY + tierInnerH / 2;

          if (t === 0) {
            // Tier 0 (Bottom): Left side open but has outer-left side panel (depth 25cm)
            const leftPanelGeo = new THREE.BoxGeometry(panelThick, tierInnerH, 0.25);
            const leftPanel = new THREE.Mesh(leftPanelGeo, woodMat);
            leftPanel.position.set(-w / 2 + panelThick / 2, tierMidY, d / 2 - 0.125);
            leftPanel.castShadow = true;
            leftPanel.receiveShadow = true;
            group.add(leftPanel);

            // Right side open: Elegant white box simulating the "02" storage drawer
            const boxW = 0.23;
            const boxD = 0.23;
            const boxH = tierInnerH * 0.85;
            const storageBoxGeo = new THREE.BoxGeometry(boxW, boxH, boxD);
            const storageBox = new THREE.Mesh(storageBoxGeo, whiteMat);
            storageBox.position.set(w / 2 - boxW / 2 - 0.01, tierBotY + boxH / 2 + 0.01, -d / 2 + boxD / 2 + 0.01);
            storageBox.castShadow = true;
            storageBox.receiveShadow = true;
            group.add(storageBox);

            // Front label detail for box
            const labelGeo = new THREE.BoxGeometry(boxW * 0.4, boxH * 0.2, 0.005);
            const label = new THREE.Mesh(labelGeo, new THREE.MeshStandardMaterial({ color: 0x4a4a4a, roughness: 0.8 }));
            label.position.set(w / 2 - boxW / 2 - 0.01, tierBotY + boxH / 2 + 0.01, -d / 2 + boxD + 0.003);
            group.add(label);

            // Left side content: A neat row of standing books
            for (let b = 0; b < 6; b++) {
              const bkH = 0.22;
              const bkD = 0.16;
              const bkW = 0.026;
              const bkGeo = new THREE.BoxGeometry(bkW, bkH, bkD);
              const bk = new THREE.Mesh(bkGeo, bookMats[b % bookMats.length]);
              bk.position.set(-w / 2 + 0.05 + b * 0.028, tierBotY + bkH / 2, d / 2 - 0.12);
              bk.rotation.y = 0.1;
              bk.castShadow = true;
              group.add(bk);
            }
          }

          else if (t === 1) {
            // Tier 1: Right side closed with a solid front box cover (width 25cm)
            const frontCoverGeo = new THREE.BoxGeometry(0.25, tierInnerH, panelThick);
            const frontCover = new THREE.Mesh(frontCoverGeo, woodMat);
            frontCover.position.set(w / 2 - 0.125, tierMidY, -d / 2 + 0.25 - panelThick / 2);
            frontCover.castShadow = true;
            frontCover.receiveShadow = true;
            group.add(frontCover);

            // Inner divider for this closed box
            const dividerGeo = new THREE.BoxGeometry(panelThick, tierInnerH, 0.25);
            const divider = new THREE.Mesh(dividerGeo, woodMat);
            divider.position.set(w / 2 - 0.25 + panelThick / 2, tierMidY, -d / 2 + 0.125);
            divider.castShadow = true;
            divider.receiveShadow = true;
            group.add(divider);

            // Left side is open: has a warm woven wicker toy basket
            const basketW = 0.20;
            const basketD = 0.20;
            const basketH = tierInnerH * 0.72;
            const basketGeo = new THREE.BoxGeometry(basketW, basketH, basketD);
            const basketMat = new THREE.MeshStandardMaterial({ color: 0xdcae7a, roughness: 0.95 }); // lovely wicker color
            const basket = new THREE.Mesh(basketGeo, basketMat);
            basket.position.set(-w / 2 + basketW / 2 + 0.025, tierBotY + basketH / 2 + 0.01, d / 2 - basketD / 2 - 0.025);
            basket.castShadow = true;
            group.add(basket);

            // Stand vertical books next to basket
            for (let b = 0; b < 3; b++) {
              const bkH = 0.20;
              const bkD = 0.15;
              const bkW = 0.025;
              const bkGeo = new THREE.BoxGeometry(bkW, bkH, bkD);
              const bk = new THREE.Mesh(bkGeo, bookMats[(b + 2) % bookMats.length]);
              bk.position.set(-w / 2 + basketW + 0.05 + b * 0.028, tierBotY + bkH / 2, d / 2 - 0.12);
              bk.castShadow = true;
              group.add(bk);
            }
          }

          else if (t === 2) {
            // Tier 2: Left side closed with a solid front box cover (width 25cm)
            const frontCoverGeo = new THREE.BoxGeometry(0.25, tierInnerH, panelThick);
            const frontCover = new THREE.Mesh(frontCoverGeo, woodMat);
            frontCover.position.set(-w / 2 + 0.125, tierMidY, d / 2 - panelThick / 2);
            frontCover.castShadow = true;
            frontCover.receiveShadow = true;
            group.add(frontCover);

            // Inner divider for this closed left box
            const dividerGeo = new THREE.BoxGeometry(panelThick, tierInnerH, 0.25);
            const divider = new THREE.Mesh(dividerGeo, woodMat);
            divider.position.set(-w / 2 + 0.25 - panelThick / 2, tierMidY, d / 2 - 0.125);
            divider.castShadow = true;
            divider.receiveShadow = true;
            group.add(divider);

            // Right side open: Elegant modern table lamp & standing books
            const lampBaseGeo = new THREE.CylinderGeometry(0.04, 0.04, 0.015, 12);
            const lampBase = new THREE.Mesh(lampBaseGeo, goldMat);
            lampBase.position.set(w / 2 - 0.12, tierBotY + 0.0075, -d / 2 + 0.12);
            group.add(lampBase);

            const lampShadeGeo = new THREE.CylinderGeometry(0.025, 0.045, 0.07, 16);
            const lampShade = new THREE.Mesh(lampShadeGeo, whiteMat);
            lampShade.position.set(w / 2 - 0.12, tierBotY + 0.06, -d / 2 + 0.12);
            lampShade.castShadow = true;
            group.add(lampShade);

            // Standing books next to divider
            for (let b = 0; b < 4; b++) {
              const bkH = 0.21;
              const bkD = 0.15;
              const bkW = 0.026;
              const bkGeo = new THREE.BoxGeometry(bkW, bkH, bkD);
              const bk = new THREE.Mesh(bkGeo, bookMats[(b + 1) % bookMats.length]);
              bk.position.set(w / 2 - 0.25 - 0.04 - b * 0.028, tierBotY + bkH / 2, -d / 2 + 0.12);
              bk.rotation.z = 0.05; // stylish lean
              bk.castShadow = true;
              group.add(bk);
            }
          }

          else if (t === 3) {
            // Tier 3: Right side closed with a solid front box cover (width 25cm)
            const frontCoverGeo = new THREE.BoxGeometry(0.25, tierInnerH, panelThick);
            const frontCover = new THREE.Mesh(frontCoverGeo, woodMat);
            frontCover.position.set(w / 2 - 0.125, tierMidY, -d / 2 + 0.25 - panelThick / 2);
            frontCover.castShadow = true;
            frontCover.receiveShadow = true;
            group.add(frontCover);

            // Inner divider
            const dividerGeo = new THREE.BoxGeometry(panelThick, tierInnerH, 0.25);
            const divider = new THREE.Mesh(dividerGeo, woodMat);
            divider.position.set(w / 2 - 0.25 + panelThick / 2, tierMidY, -d / 2 + 0.125);
            divider.castShadow = true;
            divider.receiveShadow = true;
            group.add(divider);

            // Left side open: A neat row of standing books
            for (let b = 0; b < 5; b++) {
              const bkH = 0.20;
              const bkD = 0.15;
              const bkW = 0.025;
              const bkGeo = new THREE.BoxGeometry(bkW, bkH, bkD);
              const bk = new THREE.Mesh(bkGeo, bookMats[(b + 4) % bookMats.length]);
              bk.position.set(-w / 2 + 0.06 + b * 0.028, tierBotY + bkH / 2, d / 2 - 0.12);
              bk.castShadow = true;
              group.add(bk);
            }
          }

          else if (t === 4) {
            // Tier 4 (Top): Left side closed with a solid front box cover (width 25cm)
            const frontCoverGeo = new THREE.BoxGeometry(0.25, tierInnerH, panelThick);
            const frontCover = new THREE.Mesh(frontCoverGeo, woodMat);
            frontCover.position.set(-w / 2 + 0.125, tierMidY, d / 2 - panelThick / 2);
            frontCover.castShadow = true;
            frontCover.receiveShadow = true;
            group.add(frontCover);

            // Divider
            const dividerGeo = new THREE.BoxGeometry(panelThick, tierInnerH, 0.25);
            const divider = new THREE.Mesh(dividerGeo, woodMat);
            divider.position.set(-w / 2 + 0.25 - panelThick / 2, tierMidY, d / 2 - 0.125);
            divider.castShadow = true;
            divider.receiveShadow = true;
            group.add(divider);

            // Right side open: Trailing potted ivy green plant cascading down
            const potH = 0.06;
            const potR = 0.04;
            const potGeo = new THREE.CylinderGeometry(potR, potR * 0.85, potH, 12);
            const pot = new THREE.Mesh(potGeo, whiteMat);
            pot.position.set(w / 2 - 0.12, tierBotY + potH / 2 + 0.005, -d / 2 + 0.12);
            pot.castShadow = true;
            group.add(pot);

            // Spherical crown for plant base
            const plantCrownGeo = new THREE.SphereGeometry(0.04, 12, 12);
            const plantCrown = new THREE.Mesh(plantCrownGeo, new THREE.MeshStandardMaterial({ color: 0x229954, roughness: 0.9 }));
            plantCrown.position.set(w / 2 - 0.12, tierBotY + potH + 0.02, -d / 2 + 0.12);
            group.add(plantCrown);

            // Cascading trailing vines hanging down the front of the shelf
            for (let v = 0; v < 3; v++) {
              const vineL = 0.15 + v * 0.08;
              const vineGeo = new THREE.CylinderGeometry(0.003, 0.001, vineL, 6);
              const vine = new THREE.Mesh(vineGeo, new THREE.MeshStandardMaterial({ color: 0x1e8449, roughness: 0.9 }));
              // Tilted forward and hanging down
              vine.rotation.x = Math.PI / 2 + 0.1;
              vine.rotation.z = (v - 1) * 0.35;
              vine.position.set(w / 2 - 0.12 + (v - 1) * 0.03, tierBotY + potH + 0.01 - vineL / 2, -d / 2 + 0.12 + 0.04);
              vine.castShadow = true;
              group.add(vine);
            }
          }
        }

        break;
      }

      case 'bookshelf_1': {
        // Solid Wood Modular Children's Bookshelf Unit (美式儿童组合实木书架1)
        // Dimensions: w = 1.23m (123cm), d = 0.33m (33cm), h = 1.56m (156cm)
        const woodMat = mainMat; // warm oak / beech wood finish
        const panelThick = 0.018; // 1.8cm solid wood panels
        const backMat = new THREE.MeshStandardMaterial({ color: 0xdcae7a, roughness: 0.9 });
        const whiteMat = new THREE.MeshStandardMaterial({ color: 0xfafafa, roughness: 0.8 });
        const yellowBoxMat = new THREE.MeshStandardMaterial({ color: 0xd4e157, roughness: 0.85 }); // pastel lime/yellow box

        const bookMats = [
          new THREE.MeshStandardMaterial({ color: 0xc39bd3, roughness: 0.85 }), // lavender
          new THREE.MeshStandardMaterial({ color: 0xf8c471, roughness: 0.85 }), // pastel orange/yellow
          new THREE.MeshStandardMaterial({ color: 0x7fb3d5, roughness: 0.85 }), // sky blue
          new THREE.MeshStandardMaterial({ color: 0x76d7c4, roughness: 0.85 }), // pastel mint
          new THREE.MeshStandardMaterial({ color: 0xf1948a, roughness: 0.85 }), // rose pink
          new THREE.MeshStandardMaterial({ color: 0x85c1e9, roughness: 0.85 }), // ocean blue
        ];

        // 3 Column positions and widths
        // Total width w = 1.23m
        // Left column width = 0.38m, Middle column width = 0.47m, Right column width = 0.38m
        const colW1 = 0.38;
        const colW2 = 0.47;
        const colW3 = 0.38;

        const leftColCenterX = -w / 2 + colW1 / 2; // -0.425
        const midColCenterX = 0;
        const rightColCenterX = w / 2 - colW3 / 2; // +0.425

        const col1LeftX = -w / 2; // -0.615
        const col1RightX = col1LeftX + colW1; // -0.235
        const col3LeftX = col1RightX + colW2; // +0.235
        const col3RightX = w / 2; // +0.615

        // Height specs:
        // Left and Right towers reach h = 1.56m with house/gable roof shapes at top
        // Middle bridge reaches hMid = 1.38m (flat top connecting shelf)
        const hTower = h; // 1.56m
        const hMid = 1.38;
        const baseH = 0.05; // 5cm bottom plinth / kickboard

        // 1. Backing panel (Warm solid wood paneling across all 3 sections)
        const backGeo = new THREE.BoxGeometry(w - 0.01, hTower, panelThick);
        const backBoard = new THREE.Mesh(backGeo, backMat);
        backBoard.position.set(0, hTower / 2, -d / 2 + panelThick / 2);
        backBoard.castShadow = true;
        backBoard.receiveShadow = true;
        group.add(backBoard);

        // 2. Vertical Divider Panels
        // Outer Left Side Panel
        const sideL = new THREE.Mesh(new THREE.BoxGeometry(panelThick, hTower, d), woodMat);
        sideL.position.set(col1LeftX + panelThick / 2, hTower / 2, 0);
        sideL.castShadow = true;
        sideL.receiveShadow = true;
        group.add(sideL);

        // Outer Right Side Panel
        const sideR = new THREE.Mesh(new THREE.BoxGeometry(panelThick, hTower, d), woodMat);
        sideR.position.set(col3RightX - panelThick / 2, hTower / 2, 0);
        sideR.castShadow = true;
        sideR.receiveShadow = true;
        group.add(sideR);

        // Inner Left Divider (between col1 and col2)
        const divL = new THREE.Mesh(new THREE.BoxGeometry(panelThick, hTower, d), woodMat);
        divL.position.set(col1RightX, hTower / 2, 0);
        divL.castShadow = true;
        divL.receiveShadow = true;
        group.add(divL);

        // Inner Right Divider (between col2 and col3)
        const divR = new THREE.Mesh(new THREE.BoxGeometry(panelThick, hTower, d), woodMat);
        divR.position.set(col3LeftX, hTower / 2, 0);
        divR.castShadow = true;
        divR.receiveShadow = true;
        group.add(divR);

        // 3. Base Plinth (Bottom kickboard across all 3 columns)
        const plinthGeo = new THREE.BoxGeometry(w, baseH, d);
        const plinth = new THREE.Mesh(plinthGeo, woodMat);
        plinth.position.set(0, baseH / 2, 0);
        plinth.castShadow = true;
        plinth.receiveShadow = true;
        group.add(plinth);

        // 4. House / Gable Roof Top Crests for Left and Right Towers
        const gableW = colW1 - panelThick; // ~0.36m
        const gableH = 0.12; // 12cm roof peak height
        const createGableRoof = (centerX: number, topY: number) => {
          const shape = new THREE.Shape();
          shape.moveTo(-gableW / 2, 0);
          shape.lineTo(0, gableH);
          shape.lineTo(gableW / 2, 0);
          shape.closePath();

          const extrudeSettings = { depth: panelThick, bevelEnabled: false };
          const roofGeo = new THREE.ExtrudeGeometry(shape, extrudeSettings);
          const roofMesh = new THREE.Mesh(roofGeo, woodMat);
          roofMesh.position.set(centerX - gableW / 2 + gableW / 2, topY, -d / 2 + panelThick / 2);
          roofMesh.castShadow = true;
          group.add(roofMesh);
        };

        createGableRoof(leftColCenterX, hTower - gableH);
        createGableRoof(rightColCenterX, hTower - gableH);

        // 5. Horizontal Shelves for each section
        // Left Column: 4 tiers
        const tierH1 = (hTower - gableH - baseH) / 4; // ~0.34m per tier
        for (let i = 0; i <= 4; i++) {
          const shelfY = baseH + i * tierH1;
          if (i > 0 && i < 4) {
            const shelfGeo = new THREE.BoxGeometry(colW1 - panelThick * 2, panelThick, d - 0.02);
            const shelf = new THREE.Mesh(shelfGeo, woodMat);
            shelf.position.set(leftColCenterX, shelfY, 0.01);
            shelf.castShadow = true;
            shelf.receiveShadow = true;
            group.add(shelf);
          }
        }

        // Right Column: 4 tiers
        for (let i = 0; i <= 4; i++) {
          const shelfY = baseH + i * tierH1;
          if (i > 0 && i < 4) {
            const shelfGeo = new THREE.BoxGeometry(colW3 - panelThick * 2, panelThick, d - 0.02);
            const shelf = new THREE.Mesh(shelfGeo, woodMat);
            shelf.position.set(rightColCenterX, shelfY, 0.01);
            shelf.castShadow = true;
            shelf.receiveShadow = true;
            group.add(shelf);
          }
        }

        // Middle Column: 4 tiers (Top at hMid = 1.38m)
        const tierH2 = (hMid - baseH) / 4; // ~0.33m per tier
        for (let i = 1; i <= 4; i++) {
          const shelfY = baseH + i * tierH2;
          const shelfGeo = new THREE.BoxGeometry(colW2 - panelThick, panelThick, d - 0.02);
          const shelf = new THREE.Mesh(shelfGeo, woodMat);
          shelf.position.set(midColCenterX, shelfY, 0.01);
          shelf.castShadow = true;
          shelf.receiveShadow = true;
          group.add(shelf);
        }

        // 6. DECORATIVE ITEMS (Books, Toys, Storage Boxes matching the photo)
        // --- Left Column Items ---
        // Bottom Tier (0): Yellow/lime storage bin
        const yellowBinW = colW1 - 0.06;
        const yellowBinH = tierH1 * 0.75;
        const yellowBinD = d - 0.06;
        const yellowBin = new THREE.Mesh(new THREE.BoxGeometry(yellowBinW, yellowBinH, yellowBinD), yellowBoxMat);
        yellowBin.position.set(leftColCenterX, baseH + yellowBinH / 2 + 0.01, 0);
        yellowBin.castShadow = true;
        group.add(yellowBin);

        // Tier 1: Books standing & leaning
        for (let b = 0; b < 6; b++) {
          const bkH = 0.22;
          const bkD = 0.18;
          const bkW = 0.025;
          const bk = new THREE.Mesh(new THREE.BoxGeometry(bkW, bkH, bkD), bookMats[b % bookMats.length]);
          bk.position.set(leftColCenterX - 0.12 + b * 0.028, baseH + tierH1 + bkH / 2 + 0.01, 0);
          if (b === 5) bk.rotation.z = -0.2; // leaning book
          bk.castShadow = true;
          group.add(bk);
        }

        // Tier 2: Plush toys (Panda & Teddy Bear)
        const pandaGroup = new THREE.Group();
        pandaGroup.position.set(leftColCenterX - 0.07, baseH + tierH1 * 2 + 0.08, 0.02);
        const pandaBody = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 12), whiteMat);
        pandaGroup.add(pandaBody);
        const pandaHead = new THREE.Mesh(new THREE.SphereGeometry(0.045, 12, 12), whiteMat);
        pandaHead.position.set(0, 0.07, 0);
        pandaGroup.add(pandaHead);
        group.add(pandaGroup);

        const bearGroup = new THREE.Group();
        bearGroup.position.set(leftColCenterX + 0.07, baseH + tierH1 * 2 + 0.08, 0.02);
        const bearMat = new THREE.MeshStandardMaterial({ color: 0xd7ccc8, roughness: 0.9 });
        const bearBody = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 12), bearMat);
        bearGroup.add(bearBody);
        const bearHead = new THREE.Mesh(new THREE.SphereGeometry(0.045, 12, 12), bearMat);
        bearHead.position.set(0, 0.07, 0);
        bearGroup.add(bearHead);
        group.add(bearGroup);

        // Tier 3 (top): Books & Egg Nightlight
        for (let b = 0; b < 4; b++) {
          const bkH = 0.20;
          const bkD = 0.16;
          const bkW = 0.024;
          const bk = new THREE.Mesh(new THREE.BoxGeometry(bkW, bkH, bkD), bookMats[(b + 2) % bookMats.length]);
          bk.position.set(leftColCenterX - 0.12 + b * 0.026, baseH + tierH1 * 3 + bkH / 2 + 0.01, 0);
          bk.castShadow = true;
          group.add(bk);
        }
        const eggLight = new THREE.Mesh(new THREE.SphereGeometry(0.04, 12, 16), whiteMat);
        eggLight.scale.set(1, 1.3, 1);
        eggLight.position.set(leftColCenterX + 0.08, baseH + tierH1 * 3 + 0.05, 0.02);
        eggLight.castShadow = true;
        group.add(eggLight);

        // --- Middle Column Items ---
        // Bottom Tier (0): White storage box with label ("Simple.")
        const whiteBoxW = colW2 - 0.08;
        const whiteBoxH = tierH2 * 0.78;
        const whiteBoxD = d - 0.06;
        const whiteBox1 = new THREE.Mesh(new THREE.BoxGeometry(whiteBoxW, whiteBoxH, whiteBoxD), whiteMat);
        whiteBox1.position.set(midColCenterX, baseH + whiteBoxH / 2 + 0.01, 0);
        whiteBox1.castShadow = true;
        group.add(whiteBox1);

        const labelGeo1 = new THREE.BoxGeometry(0.12, 0.05, 0.005);
        const labelMat1 = new THREE.MeshStandardMaterial({ color: 0x424242, roughness: 0.8 });
        const label1 = new THREE.Mesh(labelGeo1, labelMat1);
        label1.position.set(midColCenterX, baseH + whiteBoxH / 2 + 0.01, whiteBoxD / 2 + 0.003);
        group.add(label1);

        // Tier 1: Picture Book displayed facing forward
        const picBookW = 0.22;
        const picBookH = 0.22;
        const picBookGeo = new THREE.BoxGeometry(picBookW, picBookH, 0.015);
        const picBookMat = new THREE.MeshStandardMaterial({ color: 0xffe0b2, roughness: 0.7 });
        const picBook = new THREE.Mesh(picBookGeo, picBookMat);
        picBook.rotation.x = -0.15;
        picBook.position.set(midColCenterX - 0.05, baseH + tierH2 + picBookH / 2 + 0.01, 0.03);
        picBook.castShadow = true;
        group.add(picBook);

        // Tier 2: Colorful children's picture books
        for (let b = 0; b < 7; b++) {
          const bkH = 0.21;
          const bkD = 0.17;
          const bkW = 0.022;
          const bk = new THREE.Mesh(new THREE.BoxGeometry(bkW, bkH, bkD), bookMats[b % bookMats.length]);
          bk.position.set(midColCenterX - 0.14 + b * 0.025, baseH + tierH2 * 2 + bkH / 2 + 0.01, 0);
          bk.castShadow = true;
          group.add(bk);
        }

        // Tier 3: Colorful books
        for (let b = 0; b < 6; b++) {
          const bkH = 0.19;
          const bkD = 0.16;
          const bkW = 0.022;
          const bk = new THREE.Mesh(new THREE.BoxGeometry(bkW, bkH, bkD), bookMats[(b + 3) % bookMats.length]);
          bk.position.set(midColCenterX - 0.12 + b * 0.025, baseH + tierH2 * 3 + bkH / 2 + 0.01, 0);
          bk.castShadow = true;
          group.add(bk);
        }

        // Top of Middle Column (Flat Top at hMid): Small wooden camera toy decor
        const toyCam = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.06, 0.04), woodMat);
        toyCam.position.set(midColCenterX, hMid + 0.03, 0);
        toyCam.castShadow = true;
        group.add(toyCam);

        // --- Right Column Items ---
        // Bottom Tier (0): White storage box with label ("Simple.")
        const whiteBox2 = new THREE.Mesh(new THREE.BoxGeometry(whiteBoxW, whiteBoxH, whiteBoxD), whiteMat);
        whiteBox2.position.set(rightColCenterX, baseH + whiteBoxH / 2 + 0.01, 0);
        whiteBox2.castShadow = true;
        group.add(whiteBox2);

        const label2 = new THREE.Mesh(labelGeo1, labelMat1);
        label2.position.set(rightColCenterX, baseH + whiteBoxH / 2 + 0.01, whiteBoxD / 2 + 0.003);
        group.add(label2);

        // Tier 1: Books + Small retro white desk fan
        for (let b = 0; b < 4; b++) {
          const bkH = 0.22;
          const bkD = 0.18;
          const bkW = 0.025;
          const bk = new THREE.Mesh(new THREE.BoxGeometry(bkW, bkH, bkD), bookMats[b % bookMats.length]);
          bk.position.set(rightColCenterX - 0.12 + b * 0.028, baseH + tierH1 + bkH / 2 + 0.01, 0);
          bk.castShadow = true;
          group.add(bk);
        }
        const fanBase = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.015, 16), whiteMat);
        fanBase.position.set(rightColCenterX + 0.08, baseH + tierH1 + 0.01, 0);
        group.add(fanBase);
        const fanHead = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.02, 16), whiteMat);
        fanHead.rotation.x = Math.PI / 2;
        fanHead.position.set(rightColCenterX + 0.08, baseH + tierH1 + 0.08, 0);
        group.add(fanHead);

        // Tier 2: Yellow and blue books
        for (let b = 0; b < 5; b++) {
          const bkH = 0.23;
          const bkD = 0.18;
          const bkW = 0.026;
          const bk = new THREE.Mesh(new THREE.BoxGeometry(bkW, bkH, bkD), bookMats[b % 2 === 0 ? 1 : 2]);
          bk.position.set(rightColCenterX - 0.12 + b * 0.028, baseH + tierH1 * 2 + bkH / 2 + 0.01, 0);
          bk.castShadow = true;
          group.add(bk);
        }

        // Tier 3 (top): Colorful books
        for (let b = 0; b < 5; b++) {
          const bkH = 0.21;
          const bkD = 0.17;
          const bkW = 0.025;
          const bk = new THREE.Mesh(new THREE.BoxGeometry(bkW, bkH, bkD), bookMats[(b + 1) % bookMats.length]);
          bk.position.set(rightColCenterX - 0.12 + b * 0.028, baseH + tierH1 * 3 + bkH / 2 + 0.01, 0);
          if (b === 4) bk.rotation.z = -0.22;
          bk.castShadow = true;
          group.add(bk);
        }

        break;
      }

      case 'bookshelf_2': {
        // Solid Wood 2-Drawer Children's Bookshelf Unit (美式儿童实木双抽书架2)
        // Dimensions: w = 0.61m (61cm), d = 0.33m (33cm), h = 1.12m (112cm)
        const woodMat = mainMat; // warm oak / beech wood finish
        const panelThick = 0.018; // 1.8cm solid wood panels
        const backMat = new THREE.MeshStandardMaterial({ color: 0xdcae7a, roughness: 0.9 });
        const drawerMat = new THREE.MeshStandardMaterial({ color: 0xe2ba8e, roughness: 0.85 }); // warm smooth drawer front
        const handleMat = new THREE.MeshStandardMaterial({ color: 0x5d4037, roughness: 0.8 }); // dark wood pentagon handle
        const whiteMat = new THREE.MeshStandardMaterial({ color: 0xfafafa, roughness: 0.8 });
        const wovenMat = new THREE.MeshStandardMaterial({ color: 0xc8b29b, roughness: 0.95 }); // woven basket

        const bookMats = [
          new THREE.MeshStandardMaterial({ color: 0x5dade2, roughness: 0.85 }), // cyan/blue
          new THREE.MeshStandardMaterial({ color: 0x58d68d, roughness: 0.85 }), // green
          new THREE.MeshStandardMaterial({ color: 0xf4d03f, roughness: 0.85 }), // yellow
          new THREE.MeshStandardMaterial({ color: 0xaf7ac5, roughness: 0.85 }), // purple
          new THREE.MeshStandardMaterial({ color: 0xec7063, roughness: 0.85 }), // red
        ];

        const baseH = 0.04; // 4cm plinth
        const drawerAreaH = 0.44; // 44cm total for 2 drawers
        const midShelfY = baseH + drawerAreaH; // 0.48m
        const topShelfY = 0.78; // 0.78m upper shelf panel
        const topSurfaceY = h; // 1.12m

        // 1. Backboard (Full height backing board with vertical wood paneling)
        const backGeo = new THREE.BoxGeometry(w - 0.01, h, panelThick);
        const backBoard = new THREE.Mesh(backGeo, backMat);
        backBoard.position.set(0, h / 2, -d / 2 + panelThick / 2);
        backBoard.castShadow = true;
        backBoard.receiveShadow = true;
        group.add(backBoard);

        // 2. Outer Carcass: Left, Right & Top Panels
        const sideGeo = new THREE.BoxGeometry(panelThick, h, d);
        const sideL = new THREE.Mesh(sideGeo, woodMat);
        sideL.position.set(-w / 2 + panelThick / 2, h / 2, 0);
        sideL.castShadow = true;
        sideL.receiveShadow = true;
        group.add(sideL);

        const sideR = new THREE.Mesh(sideGeo, woodMat);
        sideR.position.set(w / 2 - panelThick / 2, h / 2, 0);
        sideR.castShadow = true;
        sideR.receiveShadow = true;
        group.add(sideR);

        const topGeo = new THREE.BoxGeometry(w, panelThick, d);
        const topPanel = new THREE.Mesh(topGeo, woodMat);
        topPanel.position.set(0, topSurfaceY - panelThick / 2, 0);
        topPanel.castShadow = true;
        topPanel.receiveShadow = true;
        group.add(topPanel);

        // Base plinth
        const plinthGeo = new THREE.BoxGeometry(w - panelThick * 2, baseH, d - 0.02);
        const plinth = new THREE.Mesh(plinthGeo, woodMat);
        plinth.position.set(0, baseH / 2, 0.01);
        plinth.castShadow = true;
        plinth.receiveShadow = true;
        group.add(plinth);

        // 3. Middle & Upper Horizontal Shelf Panels
        const shelfGeo = new THREE.BoxGeometry(w - panelThick * 2, panelThick, d - 0.02);

        const midShelf = new THREE.Mesh(shelfGeo, woodMat);
        midShelf.position.set(0, midShelfY, 0.01);
        midShelf.castShadow = true;
        midShelf.receiveShadow = true;
        group.add(midShelf);

        const upperShelf = new THREE.Mesh(shelfGeo, woodMat);
        upperShelf.position.set(0, topShelfY, 0.01);
        upperShelf.castShadow = true;
        upperShelf.receiveShadow = true;
        group.add(upperShelf);

        // 4. Two Bottom Drawers with Pentagon Wood Handles
        const drwW = w - panelThick * 2 - 0.008;
        const drwH = (drawerAreaH - 0.015) / 2; // ~0.21m each
        const drwD = 0.02; // drawer face thickness

        // Helper to create house/pentagon shape handle
        const createPentagonHandle = () => {
          const shape = new THREE.Shape();
          const hw = 0.02;
          const hh = 0.025;
          shape.moveTo(-hw, -hh / 2);
          shape.lineTo(hw, -hh / 2);
          shape.lineTo(hw, hh / 4);
          shape.lineTo(0, hh / 2);
          shape.lineTo(-hw, hh / 4);
          shape.closePath();

          const extrudeSettings = { depth: 0.018, bevelEnabled: false };
          const handleGeo = new THREE.ExtrudeGeometry(shape, extrudeSettings);
          return new THREE.Mesh(handleGeo, handleMat);
        };

        // Bottom Drawer (Drawer 1)
        const drw1Y = baseH + drwH / 2 + 0.002;
        const drwFace1 = new THREE.Mesh(new THREE.BoxGeometry(drwW, drwH - 0.004, drwD), drawerMat);
        drwFace1.position.set(0, drw1Y, d / 2 - drwD / 2);
        drwFace1.castShadow = true;
        group.add(drwFace1);

        const handle1 = createPentagonHandle();
        handle1.position.set(0, drw1Y, d / 2 + 0.002);
        handle1.castShadow = true;
        group.add(handle1);

        // Top Drawer (Drawer 2)
        const drw2Y = baseH + drwH + drwH / 2 + 0.006;
        const drwFace2 = new THREE.Mesh(new THREE.BoxGeometry(drwW, drwH - 0.004, drwD), drawerMat);
        drwFace2.position.set(0, drw2Y, d / 2 - drwD / 2);
        drwFace2.castShadow = true;
        group.add(drwFace2);

        const handle2 = createPentagonHandle();
        handle2.position.set(0, drw2Y, d / 2 + 0.002);
        handle2.castShadow = true;
        group.add(handle2);

        // 5. Decorative Items
        // --- Middle Shelf Tier (from midShelfY = 0.48m to topShelfY = 0.78m) ---
        // Left: Row of books standing
        for (let b = 0; b < 6; b++) {
          const bkH = 0.22;
          const bkD = 0.18;
          const bkW = 0.024;
          const bk = new THREE.Mesh(new THREE.BoxGeometry(bkW, bkH, bkD), bookMats[b % bookMats.length]);
          bk.position.set(-w / 2 + 0.06 + b * 0.026, midShelfY + panelThick / 2 + bkH / 2 + 0.005, 0);
          if (b === 5) bk.rotation.z = -0.2; // leaning book
          bk.castShadow = true;
          group.add(bk);
        }

        // Right: Woven basket storage bin
        const basketW = 0.18;
        const basketH = 0.14;
        const basketD = 0.20;
        const basket = new THREE.Mesh(new THREE.BoxGeometry(basketW, basketH, basketD), wovenMat);
        basket.position.set(w / 2 - 0.13, midShelfY + panelThick / 2 + basketH / 2 + 0.005, 0);
        basket.castShadow = true;
        group.add(basket);

        // --- Upper Shelf Tier (from topShelfY = 0.78m to topSurfaceY = 1.12m) ---
        // Pen Holders with stationary markers/pens
        const holderMat = new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.85, roughness: 0.3 });
        const penHolder1 = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.16, 0.09), holderMat);
        penHolder1.position.set(-w / 2 + 0.12, topShelfY + panelThick / 2 + 0.08 + 0.005, 0);
        penHolder1.castShadow = true;
        group.add(penHolder1);

        const penHolder2 = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.15, 0.08), holderMat);
        penHolder2.position.set(w / 2 - 0.11, topShelfY + panelThick / 2 + 0.075 + 0.005, 0);
        penHolder2.castShadow = true;
        group.add(penHolder2);

        // Middle vase / art piece
        const greenVaseMat = new THREE.MeshStandardMaterial({ color: 0x4895ef, roughness: 0.4 });
        const vase = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.035, 0.18, 16), greenVaseMat);
        vase.position.set(0, topShelfY + panelThick / 2 + 0.09 + 0.005, 0);
        vase.castShadow = true;
        group.add(vase);

        // --- Top Surface (above h = 1.12m) ---
        // Minimalist desk clock
        const clockBody = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.02, 24), whiteMat);
        clockBody.rotation.x = Math.PI / 2;
        clockBody.position.set(0.08, topSurfaceY + 0.05, 0);
        clockBody.castShadow = true;
        group.add(clockBody);

        const clockBase = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.01, 0.03), woodMat);
        clockBase.position.set(0.08, topSurfaceY + 0.005, 0);
        group.add(clockBase);

        break;
      }

      case 'bookshelf_3': {
        // Solid Wood Modular Children's Bookshelf Unit 3 (美式儿童组合实木书架3 - 矮款)
        // Dimensions: w = 1.23m (123cm), d = 0.33m (33cm), h = 1.21m (121cm)
        const woodMat = mainMat; // warm oak / beech wood finish
        const panelThick = 0.018; // 1.8cm solid wood panels
        const backMat = new THREE.MeshStandardMaterial({ color: 0xdcae7a, roughness: 0.9 });
        const whiteMat = new THREE.MeshStandardMaterial({ color: 0xfafafa, roughness: 0.8 });
        const wovenMat = new THREE.MeshStandardMaterial({ color: 0xd7ccc8, roughness: 0.95 }); // rattan woven texture
        const greyGridMat = new THREE.MeshStandardMaterial({ color: 0xe0e0e0, roughness: 0.7 }); // organizer drawers
        const fabricMat = new THREE.MeshStandardMaterial({ color: 0xd7ccc8, roughness: 0.9 }); // fabric basket

        const bookMats = [
          new THREE.MeshStandardMaterial({ color: 0x58d68d, roughness: 0.85 }), // green
          new THREE.MeshStandardMaterial({ color: 0x5dade2, roughness: 0.85 }), // blue
          new THREE.MeshStandardMaterial({ color: 0xf4d03f, roughness: 0.85 }), // yellow
          new THREE.MeshStandardMaterial({ color: 0xec7063, roughness: 0.85 }), // coral/red
        ];

        // 3 Column positions and widths
        const colW1 = 0.38;
        const colW2 = 0.47;
        const colW3 = 0.38;

        const leftColCenterX = -w / 2 + colW1 / 2; // -0.425
        const midColCenterX = 0;
        const rightColCenterX = w / 2 - colW3 / 2; // +0.425

        const col1LeftX = -w / 2;
        const col1RightX = col1LeftX + colW1;
        const col3LeftX = col1RightX + colW2;
        const col3RightX = w / 2;

        const hTower = h; // 1.21m
        const hMid = 1.03; // 1.03m flat top bridge
        const baseH = 0.05; // 5cm plinth

        // 1. Backing panel
        const backBoard = new THREE.Mesh(new THREE.BoxGeometry(w - 0.01, hTower, panelThick), backMat);
        backBoard.position.set(0, hTower / 2, -d / 2 + panelThick / 2);
        backBoard.castShadow = true;
        backBoard.receiveShadow = true;
        group.add(backBoard);

        // 2. Vertical Panels
        const sideL = new THREE.Mesh(new THREE.BoxGeometry(panelThick, hTower, d), woodMat);
        sideL.position.set(col1LeftX + panelThick / 2, hTower / 2, 0);
        sideL.castShadow = true;
        sideL.receiveShadow = true;
        group.add(sideL);

        const sideR = new THREE.Mesh(new THREE.BoxGeometry(panelThick, hTower, d), woodMat);
        sideR.position.set(col3RightX - panelThick / 2, hTower / 2, 0);
        sideR.castShadow = true;
        sideR.receiveShadow = true;
        group.add(sideR);

        const divL = new THREE.Mesh(new THREE.BoxGeometry(panelThick, hTower, d), woodMat);
        divL.position.set(col1RightX, hTower / 2, 0);
        divL.castShadow = true;
        divL.receiveShadow = true;
        group.add(divL);

        const divR = new THREE.Mesh(new THREE.BoxGeometry(panelThick, hTower, d), woodMat);
        divR.position.set(col3LeftX, hTower / 2, 0);
        divR.castShadow = true;
        divR.receiveShadow = true;
        group.add(divR);

        // 3. Base Plinth
        const plinth = new THREE.Mesh(new THREE.BoxGeometry(w, baseH, d), woodMat);
        plinth.position.set(0, baseH / 2, 0);
        plinth.castShadow = true;
        plinth.receiveShadow = true;
        group.add(plinth);

        // 4. Gable Roof Top Crests for Left & Right Towers
        const gableW = colW1 - panelThick;
        const gableH = 0.11;
        const createGableRoof = (centerX: number, topY: number) => {
          const shape = new THREE.Shape();
          shape.moveTo(-gableW / 2, 0);
          shape.lineTo(0, gableH);
          shape.lineTo(gableW / 2, 0);
          shape.closePath();

          const extrudeSettings = { depth: panelThick, bevelEnabled: false };
          const roofGeo = new THREE.ExtrudeGeometry(shape, extrudeSettings);
          const roofMesh = new THREE.Mesh(roofGeo, woodMat);
          roofMesh.position.set(centerX, topY, -d / 2 + panelThick / 2);
          roofMesh.castShadow = true;
          group.add(roofMesh);
        };

        createGableRoof(leftColCenterX, hTower - gableH);
        createGableRoof(rightColCenterX, hTower - gableH);

        // 5. Horizontal Shelves
        // Left Column: 3 tiers (4 horizontal panels)
        const tierH1 = (hTower - gableH - baseH) / 3; // ~0.35m per tier
        for (let i = 1; i <= 2; i++) {
          const shelf = new THREE.Mesh(new THREE.BoxGeometry(colW1 - panelThick * 2, panelThick, d - 0.02), woodMat);
          shelf.position.set(leftColCenterX, baseH + i * tierH1, 0.01);
          shelf.castShadow = true;
          shelf.receiveShadow = true;
          group.add(shelf);
        }

        // Right Column: 3 tiers
        for (let i = 1; i <= 2; i++) {
          const shelf = new THREE.Mesh(new THREE.BoxGeometry(colW3 - panelThick * 2, panelThick, d - 0.02), woodMat);
          shelf.position.set(rightColCenterX, baseH + i * tierH1, 0.01);
          shelf.castShadow = true;
          shelf.receiveShadow = true;
          group.add(shelf);
        }

        // Middle Column: 3 tiers (Top at hMid = 1.03m)
        const tierH2 = (hMid - baseH) / 3; // ~0.33m per tier
        for (let i = 1; i <= 3; i++) {
          const shelf = new THREE.Mesh(new THREE.BoxGeometry(colW2 - panelThick, panelThick, d - 0.02), woodMat);
          shelf.position.set(midColCenterX, baseH + i * tierH2, 0.01);
          shelf.castShadow = true;
          shelf.receiveShadow = true;
          group.add(shelf);
        }

        // 6. DECORATIVE ITEMS (Matching the photo exactly)
        // --- Left Column Items ---
        // Bottom Tier: White storage box ("Simple.")
        const whiteBoxW = colW1 - 0.06;
        const whiteBoxH = tierH1 * 0.76;
        const whiteBoxD = d - 0.06;
        const whiteBoxL = new THREE.Mesh(new THREE.BoxGeometry(whiteBoxW, whiteBoxH, whiteBoxD), whiteMat);
        whiteBoxL.position.set(leftColCenterX, baseH + whiteBoxH / 2 + 0.01, 0);
        whiteBoxL.castShadow = true;
        group.add(whiteBoxL);

        // Tier 1: Forward-displayed picture book (Cat illustration)
        const catBookW = 0.20;
        const catBookH = 0.20;
        const catBookMat = new THREE.MeshStandardMaterial({ color: 0xffecb3, roughness: 0.7 });
        const catBook = new THREE.Mesh(new THREE.BoxGeometry(catBookW, catBookH, 0.015), catBookMat);
        catBook.rotation.x = -0.12;
        catBook.position.set(leftColCenterX, baseH + tierH1 + catBookH / 2 + 0.01, 0.02);
        catBook.castShadow = true;
        group.add(catBook);

        // Tier 2 (top): Desk drawer organizer unit + cup
        const orgW = 0.18;
        const orgH = 0.18;
        const orgD = 0.16;
        const organizer = new THREE.Mesh(new THREE.BoxGeometry(orgW, orgH, orgD), greyGridMat);
        organizer.position.set(leftColCenterX + 0.05, baseH + tierH1 * 2 + orgH / 2 + 0.01, 0);
        organizer.castShadow = true;
        group.add(organizer);

        const pinkCupMat = new THREE.MeshStandardMaterial({ color: 0xf8bbd0, roughness: 0.8 });
        const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.10, 16), pinkCupMat);
        cup.position.set(leftColCenterX - 0.10, baseH + tierH1 * 2 + 0.05 + 0.01, 0.01);
        cup.castShadow = true;
        group.add(cup);

        // --- Middle Column Items ---
        // Bottom Tier: White storage box with label ("701")
        const whiteBoxM = new THREE.Mesh(new THREE.BoxGeometry(colW2 - 0.08, whiteBoxH, whiteBoxD), whiteMat);
        whiteBoxM.position.set(midColCenterX, baseH + whiteBoxH / 2 + 0.01, 0);
        whiteBoxM.castShadow = true;
        group.add(whiteBoxM);

        const labelM = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.05, 0.005), new THREE.MeshStandardMaterial({ color: 0x424242, roughness: 0.8 }));
        labelM.position.set(midColCenterX + 0.10, baseH + 0.05, whiteBoxD / 2 + 0.003);
        group.add(labelM);

        // Tier 1: Horizontal book stack + Green picture book
        for (let bk = 0; bk < 4; bk++) {
          const stackBk = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.02, 0.16), bookMats[bk % bookMats.length]);
          stackBk.position.set(midColCenterX, baseH + tierH2 + 0.01 + bk * 0.022, 0);
          stackBk.castShadow = true;
          group.add(stackBk);
        }
        const greenBook = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 0.015), bookMats[0]);
        greenBook.rotation.x = -0.15;
        greenBook.position.set(midColCenterX, baseH + tierH2 + 0.09 + 0.09, 0.03);
        greenBook.castShadow = true;
        group.add(greenBook);

        // Tier 2: Mirror frame + Rainbow arch toy + Mini house blocks
        const mirrorFrame = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.18, 0.02), woodMat);
        mirrorFrame.position.set(midColCenterX - 0.06, baseH + tierH2 * 2 + 0.09 + 0.01, -0.04);
        mirrorFrame.castShadow = true;
        group.add(mirrorFrame);

        const rainbowMat = new THREE.MeshStandardMaterial({ color: 0xff8a65, roughness: 0.8 });
        const rainbow = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.015, 8, 16, Math.PI), rainbowMat);
        rainbow.position.set(midColCenterX - 0.08, baseH + tierH2 * 2 + 0.01, 0.04);
        rainbow.castShadow = true;
        group.add(rainbow);

        // Top Bridge (hMid = 1.03m): Plush Kangaroo Toy!
        const kangarooGroup = new THREE.Group();
        kangarooGroup.position.set(midColCenterX, hMid + 0.01, 0);
        const kooMat = new THREE.MeshStandardMaterial({ color: 0x8d6e63, roughness: 0.9 });
        const kooBody = new THREE.Mesh(new THREE.SphereGeometry(0.08, 12, 12), kooMat);
        kooBody.scale.set(1, 1.4, 1);
        kooBody.position.set(0, 0.08, 0);
        kangarooGroup.add(kooBody);

        const kooHead = new THREE.Mesh(new THREE.SphereGeometry(0.05, 12, 12), kooMat);
        kooHead.position.set(0, 0.22, 0.02);
        kangarooGroup.add(kooHead);

        const kooEars = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.06, 0.01), kooMat);
        kooEars.position.set(0.025, 0.27, 0.02);
        kooEars.rotation.z = -0.2;
        kangarooGroup.add(kooEars);

        kangarooGroup.castShadow = true;
        group.add(kangarooGroup);

        // --- Right Column Items ---
        // Bottom Tier: Woven rattan storage basket with handle hole
        const rattanW = colW3 - 0.06;
        const rattanH = tierH1 * 0.80;
        const rattanD = d - 0.06;
        const rattanBox = new THREE.Mesh(new THREE.BoxGeometry(rattanW, rattanH, rattanD), wovenMat);
        rattanBox.position.set(rightColCenterX, baseH + rattanH / 2 + 0.01, 0);
        rattanBox.castShadow = true;
        group.add(rattanBox);

        // Tier 1: Oval soft fabric container
        const fabricBox = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.14, 16), fabricMat);
        fabricBox.scale.set(1.2, 1, 0.8);
        fabricBox.position.set(rightColCenterX, baseH + tierH1 + 0.07 + 0.01, 0);
        fabricBox.castShadow = true;
        group.add(fabricBox);

        // Tier 2 (top): Forward picture book + Acorn decor + Clock
        const picBook2 = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.22, 0.015), catBookMat);
        picBook2.rotation.x = -0.12;
        picBook2.position.set(rightColCenterX, baseH + tierH1 * 2 + 0.11 + 0.01, -0.02);
        picBook2.castShadow = true;
        group.add(picBook2);

        const clockFrame = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.02), woodMat);
        clockFrame.position.set(rightColCenterX + 0.09, baseH + tierH1 * 2 + 0.04 + 0.01, 0.04);
        clockFrame.castShadow = true;
        group.add(clockFrame);

        break;
      }

      case 'single_column_cabinet': {
        // Solid Wood Single-Column Modular Low Cabinet / Shelf (美式单列组合矮柜)
        // Dimensions: w = 0.42m (42cm), d = 0.33m (33cm), h = 1.21m (121cm)
        const woodMat = mainMat; // warm oak / beech wood finish
        const panelThick = 0.018; // 1.8cm solid wood panels
        const backMat = new THREE.MeshStandardMaterial({ color: 0xdcae7a, roughness: 0.9 });
        const wovenMat = new THREE.MeshStandardMaterial({ color: 0xdfd3c3, roughness: 0.95 }); // rattan woven basket
        const goldFrameMat = new THREE.MeshStandardMaterial({ color: 0xd4ac0d, roughness: 0.5 }); // yellow/gold picture frame
        const toyBoxMat = new THREE.MeshStandardMaterial({ color: 0x3e2723, roughness: 0.8 }); // dark wooden toy box
        const knightMat = new THREE.MeshStandardMaterial({ color: 0xa1887f, roughness: 0.8 }); // wooden knight figurine

        const baseH = 0.05; // 5cm bottom plinth
        const gableH = 0.11; // 11cm house shape top crest
        const tierH = (h - gableH - baseH) / 3; // ~0.35m per tier

        // 1. Backing panel (Full height backboard)
        const backBoard = new THREE.Mesh(new THREE.BoxGeometry(w - 0.01, h, panelThick), backMat);
        backBoard.position.set(0, h / 2, -d / 2 + panelThick / 2);
        backBoard.castShadow = true;
        backBoard.receiveShadow = true;
        group.add(backBoard);

        // 2. Left and Right Vertical Panels
        const sideGeo = new THREE.BoxGeometry(panelThick, h - gableH, d);
        const sideL = new THREE.Mesh(sideGeo, woodMat);
        sideL.position.set(-w / 2 + panelThick / 2, (h - gableH) / 2, 0);
        sideL.castShadow = true;
        sideL.receiveShadow = true;
        group.add(sideL);

        const sideR = new THREE.Mesh(sideGeo, woodMat);
        sideR.position.set(w / 2 - panelThick / 2, (h - gableH) / 2, 0);
        sideR.castShadow = true;
        sideR.receiveShadow = true;
        group.add(sideR);

        // 3. Base Plinth
        const plinth = new THREE.Mesh(new THREE.BoxGeometry(w, baseH, d), woodMat);
        plinth.position.set(0, baseH / 2, 0);
        plinth.castShadow = true;
        plinth.receiveShadow = true;
        group.add(plinth);

        // 4. House / Gable Roof Top Crest
        const gableW = w - panelThick * 2;
        const shape = new THREE.Shape();
        shape.moveTo(-gableW / 2, 0);
        shape.lineTo(0, gableH);
        shape.lineTo(gableW / 2, 0);
        shape.closePath();

        const extrudeSettings = { depth: panelThick, bevelEnabled: false };
        const roofGeo = new THREE.ExtrudeGeometry(shape, extrudeSettings);
        const roofMesh = new THREE.Mesh(roofGeo, woodMat);
        roofMesh.position.set(0, h - gableH, -d / 2 + panelThick / 2);
        roofMesh.castShadow = true;
        group.add(roofMesh);

        // 5. Horizontal Shelves (3 Tiers -> 2 internal shelf boards + top board)
        const shelfGeo = new THREE.BoxGeometry(w - panelThick * 2, panelThick, d - 0.02);

        // Tier 1 Shelf (above bottom tier)
        const shelf1 = new THREE.Mesh(shelfGeo, woodMat);
        shelf1.position.set(0, baseH + tierH, 0.01);
        shelf1.castShadow = true;
        shelf1.receiveShadow = true;
        group.add(shelf1);

        // Tier 2 Shelf (above middle tier)
        const shelf2 = new THREE.Mesh(shelfGeo, woodMat);
        shelf2.position.set(0, baseH + tierH * 2, 0.01);
        shelf2.castShadow = true;
        shelf2.receiveShadow = true;
        group.add(shelf2);

        // Top Shelf Board (below gable roof)
        const topShelf = new THREE.Mesh(shelfGeo, woodMat);
        topShelf.position.set(0, h - gableH, 0.01);
        topShelf.castShadow = true;
        topShelf.receiveShadow = true;
        group.add(topShelf);

        // 6. DECORATIVE PROPS (Matching the photo)
        // --- Bottom Tier (Tier 0): Woven rattan basket ---
        const basketW = w - 0.08;
        const basketH = tierH * 0.78;
        const basketD = d - 0.06;
        const basket = new THREE.Mesh(new THREE.BoxGeometry(basketW, basketH, basketD), wovenMat);
        basket.position.set(0, baseH + basketH / 2 + 0.01, 0);
        basket.castShadow = true;
        group.add(basket);

        // --- Middle Tier (Tier 1): Toy box + Wooden knight figure ---
        const toyBox = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 0.12), toyBoxMat);
        toyBox.position.set(-w / 4 + 0.01, baseH + tierH + 0.06 + 0.005, 0.02);
        toyBox.castShadow = true;
        group.add(toyBox);

        // Knight figurine
        const knightGroup = new THREE.Group();
        knightGroup.position.set(w / 4 - 0.02, baseH + tierH + 0.01, 0.02);
        const knightBody = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.045, 0.15, 12), knightMat);
        knightBody.position.set(0, 0.075, 0);
        knightGroup.add(knightBody);

        const knightHead = new THREE.Mesh(new THREE.SphereGeometry(0.03, 12, 12), knightMat);
        knightHead.position.set(0, 0.17, 0);
        knightGroup.add(knightHead);

        const knightHat = new THREE.Mesh(new THREE.ConeGeometry(0.025, 0.05, 12), knightMat);
        knightHat.position.set(0, 0.21, 0);
        knightGroup.add(knightHat);

        knightGroup.castShadow = true;
        group.add(knightGroup);

        // --- Top Tier (Tier 2): Wooden monkey + Yellow picture frame ---
        // Yellow Picture Frame (standing against back)
        const frameW = 0.18;
        const frameH = 0.22;
        const frameGeo = new THREE.BoxGeometry(frameW, frameH, 0.015);
        const pictureFrame = new THREE.Mesh(frameGeo, goldFrameMat);
        pictureFrame.rotation.x = -0.12;
        pictureFrame.position.set(0.04, baseH + tierH * 2 + frameH / 2 + 0.01, -0.02);
        pictureFrame.castShadow = true;
        group.add(pictureFrame);

        // Wooden Monkey toy figurine
        const monkeyGroup = new THREE.Group();
        monkeyGroup.position.set(-0.08, baseH + tierH * 2 + 0.01, 0.04);
        const monkeyMat = new THREE.MeshStandardMaterial({ color: 0x8d6e63, roughness: 0.8 });

        const monkeyTorso = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 0.08, 12), monkeyMat);
        monkeyTorso.position.set(0, 0.04, 0);
        monkeyGroup.add(monkeyTorso);

        const monkeyHead = new THREE.Mesh(new THREE.SphereGeometry(0.03, 12, 12), monkeyMat);
        monkeyHead.position.set(0, 0.10, 0);
        monkeyGroup.add(monkeyHead);

        monkeyGroup.castShadow = true;
        group.add(monkeyGroup);

        break;
      }

      case 'single_column_tall_cabinet': {
        // Solid Wood Single-Column Modular Tall Cabinet / Shelf (美式单列组合高柜)
        // Dimensions: w = 0.42m (42cm), d = 0.33m (33cm), h = 1.56m (156cm)
        const woodMat = mainMat; // warm oak / beech wood finish
        const panelThick = 0.018; // 1.8cm solid wood panels
        const backMat = new THREE.MeshStandardMaterial({ color: 0xdcae7a, roughness: 0.9 });
        const wovenMat = new THREE.MeshStandardMaterial({ color: 0xdfd3c3, roughness: 0.95 }); // rattan woven basket
        const whiteBoxMat = new THREE.MeshStandardMaterial({ color: 0xfafafa, roughness: 0.8 });
        const goldFrameMat = new THREE.MeshStandardMaterial({ color: 0xd4ac0d, roughness: 0.5 }); // picture frame
        const toyBoxMat = new THREE.MeshStandardMaterial({ color: 0x3e2723, roughness: 0.8 }); // dark wooden toy box
        const knightMat = new THREE.MeshStandardMaterial({ color: 0xa1887f, roughness: 0.8 }); // wooden knight figurine

        const bookMats = [
          new THREE.MeshStandardMaterial({ color: 0x58d68d, roughness: 0.85 }), // green
          new THREE.MeshStandardMaterial({ color: 0x5dade2, roughness: 0.85 }), // blue
          new THREE.MeshStandardMaterial({ color: 0xf4d03f, roughness: 0.85 }), // yellow
          new THREE.MeshStandardMaterial({ color: 0xec7063, roughness: 0.85 }), // red
        ];

        const baseH = 0.05; // 5cm bottom plinth
        const gableH = 0.11; // 11cm house shape top crest
        const tierH = (h - gableH - baseH) / 4; // ~0.35m per tier (4 tiers)

        // 1. Backing panel (Full height backboard)
        const backBoard = new THREE.Mesh(new THREE.BoxGeometry(w - 0.01, h, panelThick), backMat);
        backBoard.position.set(0, h / 2, -d / 2 + panelThick / 2);
        backBoard.castShadow = true;
        backBoard.receiveShadow = true;
        group.add(backBoard);

        // 2. Left and Right Vertical Panels
        const sideGeo = new THREE.BoxGeometry(panelThick, h - gableH, d);
        const sideL = new THREE.Mesh(sideGeo, woodMat);
        sideL.position.set(-w / 2 + panelThick / 2, (h - gableH) / 2, 0);
        sideL.castShadow = true;
        sideL.receiveShadow = true;
        group.add(sideL);

        const sideR = new THREE.Mesh(sideGeo, woodMat);
        sideR.position.set(w / 2 - panelThick / 2, (h - gableH) / 2, 0);
        sideR.castShadow = true;
        sideR.receiveShadow = true;
        group.add(sideR);

        // 3. Base Plinth
        const plinth = new THREE.Mesh(new THREE.BoxGeometry(w, baseH, d), woodMat);
        plinth.position.set(0, baseH / 2, 0);
        plinth.castShadow = true;
        plinth.receiveShadow = true;
        group.add(plinth);

        // 4. House / Gable Roof Top Crest
        const gableW = w - panelThick * 2;
        const shape = new THREE.Shape();
        shape.moveTo(-gableW / 2, 0);
        shape.lineTo(0, gableH);
        shape.lineTo(gableW / 2, 0);
        shape.closePath();

        const extrudeSettings = { depth: panelThick, bevelEnabled: false };
        const roofGeo = new THREE.ExtrudeGeometry(shape, extrudeSettings);
        const roofMesh = new THREE.Mesh(roofGeo, woodMat);
        roofMesh.position.set(0, h - gableH, -d / 2 + panelThick / 2);
        roofMesh.castShadow = true;
        group.add(roofMesh);

        // 5. Horizontal Shelves (4 Tiers -> 3 internal shelf boards + top board)
        const shelfGeo = new THREE.BoxGeometry(w - panelThick * 2, panelThick, d - 0.02);

        for (let i = 1; i <= 3; i++) {
          const shelf = new THREE.Mesh(shelfGeo, woodMat);
          shelf.position.set(0, baseH + tierH * i, 0.01);
          shelf.castShadow = true;
          shelf.receiveShadow = true;
          group.add(shelf);
        }

        // Top Shelf Board (below gable roof)
        const topShelf = new THREE.Mesh(shelfGeo, woodMat);
        topShelf.position.set(0, h - gableH, 0.01);
        topShelf.castShadow = true;
        topShelf.receiveShadow = true;
        group.add(topShelf);

        // 6. DECORATIVE PROPS
        // --- Bottom Tier (Tier 0): Woven rattan basket ---
        const basketW = w - 0.08;
        const basketH = tierH * 0.78;
        const basketD = d - 0.06;
        const basket = new THREE.Mesh(new THREE.BoxGeometry(basketW, basketH, basketD), wovenMat);
        basket.position.set(0, baseH + basketH / 2 + 0.01, 0);
        basket.castShadow = true;
        group.add(basket);

        // --- Tier 1: White storage box ---
        const boxW = w - 0.08;
        const boxH = tierH * 0.75;
        const boxD = d - 0.06;
        const whiteBox = new THREE.Mesh(new THREE.BoxGeometry(boxW, boxH, boxD), whiteBoxMat);
        whiteBox.position.set(0, baseH + tierH + boxH / 2 + 0.01, 0);
        whiteBox.castShadow = true;
        group.add(whiteBox);

        // --- Tier 2: Books standing + Toy box ---
        for (let b = 0; b < 5; b++) {
          const bkH = 0.22;
          const bkD = 0.18;
          const bkW = 0.024;
          const bk = new THREE.Mesh(new THREE.BoxGeometry(bkW, bkH, bkD), bookMats[b % bookMats.length]);
          bk.position.set(-w / 2 + 0.08 + b * 0.026, baseH + tierH * 2 + bkH / 2 + 0.01, 0);
          if (b === 4) bk.rotation.z = -0.2;
          bk.castShadow = true;
          group.add(bk);
        }

        const toyBox = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 0.12), toyBoxMat);
        toyBox.position.set(w / 4 - 0.01, baseH + tierH * 2 + 0.06 + 0.005, 0.02);
        toyBox.castShadow = true;
        group.add(toyBox);

        // --- Tier 3 (top tier): Picture frame + Knight figurine ---
        const frameW = 0.16;
        const frameH = 0.20;
        const pictureFrame = new THREE.Mesh(new THREE.BoxGeometry(frameW, frameH, 0.015), goldFrameMat);
        pictureFrame.rotation.x = -0.12;
        pictureFrame.position.set(-0.06, baseH + tierH * 3 + frameH / 2 + 0.01, -0.02);
        pictureFrame.castShadow = true;
        group.add(pictureFrame);

        const knightGroup = new THREE.Group();
        knightGroup.position.set(0.08, baseH + tierH * 3 + 0.01, 0.02);
        const knightBody = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.038, 0.14, 12), knightMat);
        knightBody.position.set(0, 0.07, 0);
        knightGroup.add(knightBody);

        const knightHead = new THREE.Mesh(new THREE.SphereGeometry(0.028, 12, 12), knightMat);
        knightHead.position.set(0, 0.15, 0);
        knightGroup.add(knightHead);

        knightGroup.castShadow = true;
        group.add(knightGroup);

        break;
      }

      case 'children_wide_storage_cabinet': {
        // European Beech Children's Wide Storage Cabinet (儿童宽置物柜)
        // Dimensions from product photo: w = 0.75m (75cm), d = 0.32m (32cm), h = 1.04m (104cm), leg clearance = 0.055m (5.5cm)
        const woodMat = mainMat; // European Beech wood natural finish
        const panelThick = 0.018; // 1.8cm solid beech wood panels
        const backMat = new THREE.MeshStandardMaterial({ color: 0xebd2b4, roughness: 0.9 });
        const darkKnobMat = new THREE.MeshStandardMaterial({ color: 0x4a2e1d, roughness: 0.7 }); // dark solid wood knob
        const doorWoodMat = new THREE.MeshStandardMaterial({ color: 0xdfb185, roughness: 0.7 });
        const whiteMat = new THREE.MeshStandardMaterial({ color: 0xfafafa, roughness: 0.8 });

        const bookMats = [
          new THREE.MeshStandardMaterial({ color: 0xc39bd3, roughness: 0.85 }), // lavender
          new THREE.MeshStandardMaterial({ color: 0x76d7c4, roughness: 0.85 }), // mint
          new THREE.MeshStandardMaterial({ color: 0xf8c471, roughness: 0.85 }), // pastel yellow
          new THREE.MeshStandardMaterial({ color: 0x85c1e9, roughness: 0.85 }), // sky blue
        ];

        const legH = 0.055; // 5.5cm cylindrical turned wooden legs
        const bodyH = h - legH; // 0.985m

        // 1. Four Cylindrical Wooden Legs (5.5cm high)
        const legR = 0.022; // 2.2cm leg radius
        const legGeo = new THREE.CylinderGeometry(legR, legR * 0.85, legH, 16);
        const legOffsetX = w / 2 - 0.05;
        const legOffsetZ = d / 2 - 0.05;

        const legPositions = [
          [-legOffsetX, legH / 2, -legOffsetZ],
          [legOffsetX, legH / 2, -legOffsetZ],
          [-legOffsetX, legH / 2, legOffsetZ],
          [legOffsetX, legH / 2, legOffsetZ],
        ];

        legPositions.forEach(([lx, ly, lz]) => {
          const leg = new THREE.Mesh(legGeo, woodMat);
          leg.position.set(lx, ly, lz);
          leg.castShadow = true;
          group.add(leg);
        });

        // 2. Outer Carcass Box (Bottom, Top, Left & Right Panels, Backboard)
        // Bottom Plate
        const bottomPlate = new THREE.Mesh(new THREE.BoxGeometry(w, panelThick, d), woodMat);
        bottomPlate.position.set(0, legH + panelThick / 2, 0);
        bottomPlate.castShadow = true;
        bottomPlate.receiveShadow = true;
        group.add(bottomPlate);

        // Top Plate
        const topPlate = new THREE.Mesh(new THREE.BoxGeometry(w, panelThick, d), woodMat);
        topPlate.position.set(0, h - panelThick / 2, 0);
        topPlate.castShadow = true;
        topPlate.receiveShadow = true;
        group.add(topPlate);

        // Outer Left Side Panel
        const sideL = new THREE.Mesh(new THREE.BoxGeometry(panelThick, bodyH - panelThick * 2, d), woodMat);
        sideL.position.set(-w / 2 + panelThick / 2, legH + bodyH / 2, 0);
        sideL.castShadow = true;
        sideL.receiveShadow = true;
        group.add(sideL);

        // Outer Right Side Panel
        const sideR = new THREE.Mesh(new THREE.BoxGeometry(panelThick, bodyH - panelThick * 2, d), woodMat);
        sideR.position.set(w / 2 - panelThick / 2, legH + bodyH / 2, 0);
        sideR.castShadow = true;
        sideR.receiveShadow = true;
        group.add(sideR);

        // Backboard
        const backBoard = new THREE.Mesh(new THREE.BoxGeometry(w - panelThick * 2, bodyH - panelThick * 2, panelThick), backMat);
        backBoard.position.set(0, legH + bodyH / 2, -d / 2 + panelThick / 2);
        backBoard.castShadow = true;
        backBoard.receiveShadow = true;
        group.add(backBoard);

        // 3. Central Vertical Divider Panel (divides into 2 equal columns)
        const innerWidth = w - panelThick * 3; // ~0.696m total inner width
        const colW = innerWidth / 2; // ~0.348m per column
        const innerH = bodyH - panelThick * 2; // ~0.949m inner height

        const midDivider = new THREE.Mesh(new THREE.BoxGeometry(panelThick, innerH, d - panelThick), woodMat);
        midDivider.position.set(0, legH + bodyH / 2, panelThick / 2);
        midDivider.castShadow = true;
        midDivider.receiveShadow = true;
        group.add(midDivider);

        // 4. Horizontal Shelves
        // Middle Horizontal Partition Shelf
        const bottomSectionH = 0.42; // bottom section height
        const midShelfY = legH + panelThick + bottomSectionH;

        const midShelf = new THREE.Mesh(new THREE.BoxGeometry(w - panelThick * 2, panelThick, d - panelThick), woodMat);
        midShelf.position.set(0, midShelfY, panelThick / 2);
        midShelf.castShadow = true;
        midShelf.receiveShadow = true;
        group.add(midShelf);

        // Upper Horizontal Shelf in Open Top Section
        const topSectionH = innerH - bottomSectionH - panelThick; // ~0.511m
        const upperShelfY = midShelfY + panelThick + topSectionH / 2;

        const upperShelf = new THREE.Mesh(new THREE.BoxGeometry(w - panelThick * 2, panelThick, d - panelThick), woodMat);
        upperShelf.position.set(0, upperShelfY, panelThick / 2);
        upperShelf.castShadow = true;
        upperShelf.receiveShadow = true;
        group.add(upperShelf);

        // 5. BOTTOM LEFT DRAWER (X < 0)
        const drawerH = 0.16; // 16cm height drawer
        const drawerW = colW - 0.006;
        const drawerY = legH + panelThick + drawerH / 2 + 0.002;
        const drawerD = 0.018; // drawer face thickness

        const drawerFace = new THREE.Mesh(new THREE.BoxGeometry(drawerW, drawerH - 0.004, drawerD), woodMat);
        drawerFace.position.set(-colW / 2 - panelThick / 2, drawerY, d / 2 - drawerD / 2);
        drawerFace.castShadow = true;
        group.add(drawerFace);

        // Dark Wooden Round Pull Knob for Drawer
        const knobR = 0.022; // 2.2cm radius round wooden knob
        const knobGeo = new THREE.CylinderGeometry(knobR, knobR * 0.9, 0.025, 20);
        knobGeo.rotateX(Math.PI / 2);
        const drawerKnob = new THREE.Mesh(knobGeo, darkKnobMat);
        drawerKnob.position.set(-colW / 2 - panelThick / 2, drawerY, d / 2 + 0.012);
        drawerKnob.castShadow = true;
        group.add(drawerKnob);

        // Horizontal shelf above the drawer in bottom left column
        const drawerShelfY = legH + panelThick + drawerH;
        const drawerTopShelf = new THREE.Mesh(new THREE.BoxGeometry(colW, panelThick, d - panelThick), woodMat);
        drawerTopShelf.position.set(-colW / 2 - panelThick / 2, drawerShelfY, panelThick / 2);
        drawerTopShelf.castShadow = true;
        group.add(drawerTopShelf);

        // 6. BOTTOM RIGHT ELEPHANT CABINET DOOR (X > 0)
        const doorH = bottomSectionH - 0.004;
        const doorW = colW - 0.006;
        const doorY = legH + panelThick + doorH / 2 + 0.002;

        const doorMesh = new THREE.Mesh(new THREE.BoxGeometry(doorW, doorH, drawerD), woodMat);
        doorMesh.position.set(colW / 2 + panelThick / 2, doorY, d / 2 - drawerD / 2);
        doorMesh.castShadow = true;
        group.add(doorMesh);

        // Adorable Elephant Carved Silhouette Overlay on bottom right door
        const elephantGroup = new THREE.Group();
        elephantGroup.position.set(colW / 2 + panelThick / 2, doorY, d / 2 + 0.001);

        // Elephant Body
        const eleBodyGeo = new THREE.CylinderGeometry(0.09, 0.09, 0.012, 24);
        eleBodyGeo.rotateX(Math.PI / 2);
        const eleBody = new THREE.Mesh(eleBodyGeo, doorWoodMat);
        eleBody.position.set(0.01, -0.02, 0);
        elephantGroup.add(eleBody);

        // Elephant Head
        const eleHeadGeo = new THREE.SphereGeometry(0.06, 16, 16);
        const eleHead = new THREE.Mesh(eleHeadGeo, doorWoodMat);
        eleHead.scale.set(1, 1, 0.2);
        eleHead.position.set(-0.04, 0.05, 0);
        elephantGroup.add(eleHead);

        // Elephant Trunk
        const trunkShape = new THREE.Shape();
        trunkShape.moveTo(0, 0);
        trunkShape.quadraticCurveTo(-0.04, -0.06, -0.03, -0.12);
        trunkShape.quadraticCurveTo(-0.01, -0.14, 0.01, -0.10);
        const trunkExt = { depth: 0.012, bevelEnabled: false };
        const trunkMesh = new THREE.Mesh(new THREE.ExtrudeGeometry(trunkShape, trunkExt), doorWoodMat);
        trunkMesh.position.set(-0.06, 0.04, -0.006);
        elephantGroup.add(trunkMesh);

        // Elephant Big Ear
        const earGeo = new THREE.CylinderGeometry(0.045, 0.045, 0.014, 16);
        earGeo.rotateX(Math.PI / 2);
        const eleEar = new THREE.Mesh(earGeo, new THREE.MeshStandardMaterial({ color: 0xce9e72, roughness: 0.75 }));
        eleEar.position.set(0.02, 0.04, 0.002);
        elephantGroup.add(eleEar);

        // Elephant Eye
        const eyeGeo = new THREE.CylinderGeometry(0.008, 0.008, 0.016, 12);
        eyeGeo.rotateX(Math.PI / 2);
        const eleEye = new THREE.Mesh(eyeGeo, darkKnobMat);
        eleEye.position.set(-0.05, 0.07, 0.004);
        elephantGroup.add(eleEye);

        group.add(elephantGroup);

        // 7. DECORATIVE ITEMS ON OPEN SHELVES & TOP
        const leftColCenterX = -colW / 2 - panelThick / 2;
        const topTierY = upperShelfY + panelThick / 2;

        for (let b = 0; b < 5; b++) {
          const bkH = 0.18;
          const bkD = 0.16;
          const bkW = 0.022;
          const bk = new THREE.Mesh(new THREE.BoxGeometry(bkW, bkH, bkD), bookMats[b % bookMats.length]);
          bk.position.set(leftColCenterX - 0.08 + b * 0.025, topTierY + bkH / 2 + 0.005, 0);
          if (b === 4) bk.rotation.z = -0.18; // leaning book
          bk.castShadow = true;
          group.add(bk);
        }

        const rightColCenterX = colW / 2 + panelThick / 2;
        const basketW = colW * 0.72;
        const basketH = 0.13;
        const basketD = d * 0.72;
        const basket = new THREE.Mesh(new THREE.BoxGeometry(basketW, basketH, basketD), whiteMat);
        basket.position.set(rightColCenterX, topTierY + basketH / 2 + 0.005, 0);
        basket.castShadow = true;
        group.add(basket);

        const topY = h;
        const clockBody = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.015, 20), whiteMat);
        clockBody.rotation.x = Math.PI / 2;
        clockBody.position.set(-0.18, topY + 0.045, 0);
        clockBody.castShadow = true;
        group.add(clockBody);

        const potMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6 });
        const plantMat = new THREE.MeshStandardMaterial({ color: 0x2e7d32, roughness: 0.85 });
        const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.03, 0.06, 16), potMat);
        pot.position.set(0.18, topY + 0.03, 0);
        pot.castShadow = true;
        group.add(pot);

        const plantCrown = new THREE.Mesh(new THREE.SphereGeometry(0.05, 12, 12), plantMat);
        plantCrown.position.set(0.18, topY + 0.08, 0);
        plantCrown.castShadow = true;
        group.add(plantCrown);

        break;
      }

      case 'children_narrow_storage_cabinet': {
        // European Beech Children's Narrow Storage Cabinet (儿童窄置物柜)
        // Dimensions: w = 0.385m (38.5cm), d = 0.32m (32cm), h = 1.04m (104cm), leg clearance = 0.055m (5.5cm)
        const woodMat = mainMat; // European Beech wood natural finish (#dfb185)
        const panelThick = 0.018; // 1.8cm solid beech wood panels
        const backMat = new THREE.MeshStandardMaterial({ color: 0xebd2b4, roughness: 0.9 });
        const darkKnobMat = new THREE.MeshStandardMaterial({ color: 0x4a2e1d, roughness: 0.7 });
        const doorWoodMat = new THREE.MeshStandardMaterial({ color: 0xdfb185, roughness: 0.7 });
        const whiteMat = new THREE.MeshStandardMaterial({ color: 0xfafafa, roughness: 0.8 });

        const bookMats = [
          new THREE.MeshStandardMaterial({ color: 0xc39bd3, roughness: 0.85 }),
          new THREE.MeshStandardMaterial({ color: 0x76d7c4, roughness: 0.85 }),
          new THREE.MeshStandardMaterial({ color: 0xf8c471, roughness: 0.85 }),
        ];

        const legH = 0.055; // 5.5cm cylindrical turned wooden legs
        const bodyH = h - legH; // 0.985m

        // 1. Four Cylindrical Wooden Legs (5.5cm high)
        const legR = 0.022;
        const legGeo = new THREE.CylinderGeometry(legR, legR * 0.85, legH, 16);
        const legOffsetX = w / 2 - 0.045;
        const legOffsetZ = d / 2 - 0.045;

        const legPositions = [
          [-legOffsetX, legH / 2, -legOffsetZ],
          [legOffsetX, legH / 2, -legOffsetZ],
          [-legOffsetX, legH / 2, legOffsetZ],
          [legOffsetX, legH / 2, legOffsetZ],
        ];

        legPositions.forEach(([lx, ly, lz]) => {
          const leg = new THREE.Mesh(legGeo, woodMat);
          leg.position.set(lx, ly, lz);
          leg.castShadow = true;
          group.add(leg);
        });

        // 2. Outer Carcass Box
        // Bottom Plate
        const bottomPlate = new THREE.Mesh(new THREE.BoxGeometry(w, panelThick, d), woodMat);
        bottomPlate.position.set(0, legH + panelThick / 2, 0);
        bottomPlate.castShadow = true;
        bottomPlate.receiveShadow = true;
        group.add(bottomPlate);

        // Top Plate
        const topPlate = new THREE.Mesh(new THREE.BoxGeometry(w, panelThick, d), woodMat);
        topPlate.position.set(0, h - panelThick / 2, 0);
        topPlate.castShadow = true;
        topPlate.receiveShadow = true;
        group.add(topPlate);

        // Outer Left Side Panel
        const sideL = new THREE.Mesh(new THREE.BoxGeometry(panelThick, bodyH - panelThick * 2, d), woodMat);
        sideL.position.set(-w / 2 + panelThick / 2, legH + bodyH / 2, 0);
        sideL.castShadow = true;
        sideL.receiveShadow = true;
        group.add(sideL);

        // Outer Right Side Panel
        const sideR = new THREE.Mesh(new THREE.BoxGeometry(panelThick, bodyH - panelThick * 2, d), woodMat);
        sideR.position.set(w / 2 - panelThick / 2, legH + bodyH / 2, 0);
        sideR.castShadow = true;
        sideR.receiveShadow = true;
        group.add(sideR);

        // Backboard
        const backBoard = new THREE.Mesh(new THREE.BoxGeometry(w - panelThick * 2, bodyH - panelThick * 2, panelThick), backMat);
        backBoard.position.set(0, legH + bodyH / 2, -d / 2 + panelThick / 2);
        backBoard.castShadow = true;
        backBoard.receiveShadow = true;
        group.add(backBoard);

        // 3. Internal Horizontal Partition Shelves
        const innerH = bodyH - panelThick * 2;
        const bottomSectionH = 0.42; // bottom cabinet section height
        const doorThick = 0.018;

        // Shelf separating bottom cabinet section from open shelves
        const bottomCabinetShelfY = legH + panelThick + bottomSectionH;
        const bottomCabinetShelf = new THREE.Mesh(new THREE.BoxGeometry(w - panelThick * 2, panelThick, d - panelThick), woodMat);
        bottomCabinetShelf.position.set(0, bottomCabinetShelfY, panelThick / 2);
        bottomCabinetShelf.castShadow = true;
        bottomCabinetShelf.receiveShadow = true;
        group.add(bottomCabinetShelf);

        // Shelf dividing upper open space into 2 cubbies
        const upperSpaceH = innerH - bottomSectionH - panelThick;
        const upperShelfY = bottomCabinetShelfY + panelThick + upperSpaceH / 2;
        const upperShelf = new THREE.Mesh(new THREE.BoxGeometry(w - panelThick * 2, panelThick, d - panelThick), woodMat);
        upperShelf.position.set(0, upperShelfY, panelThick / 2);
        upperShelf.castShadow = true;
        upperShelf.receiveShadow = true;
        group.add(upperShelf);

        // 4. Bottom Cabinet Door
        const doorW = w - panelThick * 2 - 0.004;
        const doorH = bottomSectionH - 0.004;
        const doorY = legH + panelThick + doorH / 2 + 0.002;

        const doorMesh = new THREE.Mesh(new THREE.BoxGeometry(doorW, doorH, doorThick), doorWoodMat);
        doorMesh.position.set(0, doorY, d / 2 - doorThick / 2);
        doorMesh.castShadow = true;
        group.add(doorMesh);

        // Decorative details on the door
        // A. Round wooden knob on the right
        const knobR = 0.018;
        const knobGeo = new THREE.CylinderGeometry(knobR, knobR * 0.9, 0.022, 16);
        knobGeo.rotateX(Math.PI / 2);
        const knob = new THREE.Mesh(knobGeo, darkKnobMat);
        knob.position.set(doorW / 2 - 0.04, doorY, d / 2 + 0.01);
        knob.castShadow = true;
        group.add(knob);

        // B. Round finger cutout hole near top left/center
        const holeR = 0.022;
        const holeGeo = new THREE.CylinderGeometry(holeR, holeR, doorThick + 0.002, 16);
        holeGeo.rotateX(Math.PI / 2);
        const holeMesh = new THREE.Mesh(holeGeo, backMat);
        holeMesh.position.set(-doorW / 2 + 0.08, doorY + doorH * 0.35, d / 2 - doorThick / 2);
        group.add(holeMesh);

        // C. Cute decorative dots/cutouts along left edge
        for (let i = 0; i < 3; i++) {
          const dotR = 0.01;
          const dotGeo = new THREE.CylinderGeometry(dotR, dotR, doorThick + 0.002, 12);
          dotGeo.rotateX(Math.PI / 2);
          const dotMesh = new THREE.Mesh(dotGeo, backMat);
          dotMesh.position.set(-doorW / 2 + 0.02, doorY - 0.12 + i * 0.08, d / 2 - doorThick / 2);
          group.add(dotMesh);
        }

        // 5. Open shelf items
        for (let b = 0; b < 3; b++) {
          const bkH = 0.16;
          const bkD = 0.16;
          const bkW = 0.022;
          const bk = new THREE.Mesh(new THREE.BoxGeometry(bkW, bkH, bkD), bookMats[b % bookMats.length]);
          bk.position.set(-0.06 + b * 0.025, upperShelfY + panelThick / 2 + bkH / 2 + 0.005, 0);
          if (b === 2) bk.rotation.z = -0.15;
          bk.castShadow = true;
          group.add(bk);
        }

        const basketW = doorW * 0.7;
        const basketH = 0.11;
        const basketD = d * 0.7;
        const basket = new THREE.Mesh(new THREE.BoxGeometry(basketW, basketH, basketD), whiteMat);
        basket.position.set(0, bottomCabinetShelfY + panelThick / 2 + upperSpaceH / 4, 0);
        basket.castShadow = true;
        group.add(basket);

        const potMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6 });
        const plantMat = new THREE.MeshStandardMaterial({ color: 0x2e7d32, roughness: 0.85 });
        const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.025, 0.05, 16), potMat);
        pot.position.set(0, h + 0.025, 0);
        pot.castShadow = true;
        group.add(pot);

        const plantCrown = new THREE.Mesh(new THREE.SphereGeometry(0.045, 12, 12), plantMat);
        plantCrown.position.set(0, h + 0.07, 0);
        plantCrown.castShadow = true;
        group.add(plantCrown);

        break;
      }

      case 'ceiling_fan_light': {
        // Ceiling canopy (mounting base at the very top of the box)
        const canopyH = 0.04;
        const canopyGeo = new THREE.CylinderGeometry(0.08, 0.08, canopyH, 16);
        const canopy = new THREE.Mesh(canopyGeo, mainMat);
        canopy.position.y = h - canopyH / 2;
        canopy.castShadow = true;
        group.add(canopy);

        // Hanging downrod
        const rodH = 0.12;
        const rodGeo = new THREE.CylinderGeometry(0.012, 0.012, rodH, 8);
        const rod = new THREE.Mesh(rodGeo, mainMat);
        rod.position.y = h - canopyH - rodH / 2;
        rod.castShadow = true;
        group.add(rod);

        // Center motor housing
        const motorH = 0.05;
        const motorGeo = new THREE.CylinderGeometry(0.11, 0.11, motorH, 16);
        const motor = new THREE.Mesh(motorGeo, mainMat);
        motor.position.y = h - canopyH - rodH - motorH / 2;
        motor.castShadow = true;
        group.add(motor);

        // Main circular light disk (with outer ring casing)
        const lightOuterH = 0.035;
        const lightOuterGeo = new THREE.CylinderGeometry(0.24, 0.24, lightOuterH, 32);
        const lightOuter = new THREE.Mesh(lightOuterGeo, mainMat);
        lightOuter.position.y = h - canopyH - rodH - motorH - lightOuterH / 2;
        lightOuter.castShadow = true;
        lightOuter.receiveShadow = true;
        group.add(lightOuter);

        // Highly glowing white LED diffuser face at the bottom
        const diffuserH = 0.01;
        const diffuserGeo = new THREE.CylinderGeometry(0.22, 0.22, diffuserH, 32);
        const diffuserMat = new THREE.MeshStandardMaterial({
          color: 0xffffff,
          emissive: 0xffffff,
          emissiveIntensity: 1.5,
          roughness: 0.2,
        });
        const diffuser = new THREE.Mesh(diffuserGeo, diffuserMat);
        // Positioned slightly protruding from the outer ring casing at the bottom
        diffuser.position.y = h - canopyH - rodH - motorH - lightOuterH + 0.005;
        group.add(diffuser);

        // 3 Curved Transparent Blades (Slightly tilted for pitch, matching the attached image)
        for (let b = 0; b < 3; b++) {
          const bladeGroup = new THREE.Group();
          const angle = (b * Math.PI * 2) / 3;
          bladeGroup.rotation.y = angle;

          // Metal connector arm extending from motor housing to blade
          const armL = 0.06;
          const armGeo = new THREE.CylinderGeometry(0.008, 0.008, armL, 8);
          const arm = new THREE.Mesh(armGeo, mainMat);
          arm.rotation.z = Math.PI / 2;
          arm.position.set(0.11 + armL / 2, 0, 0);
          arm.castShadow = true;
          bladeGroup.add(arm);

          // Transparent glass/acrylic wing blade
          const wingW = 0.24; // outwards
          const wingD = 0.12; // width of blade
          const wingH = 0.008; // thickness
          const wingGeo = new THREE.BoxGeometry(wingW, wingH, wingD);
          const wing = new THREE.Mesh(wingGeo, glassMat);
          // Position at the end of the connector arm
          wing.position.set(0.11 + armL + wingW / 2 - 0.02, 0.005, 0);
          // Tilt the blade (aerodynamic pitch)
          wing.rotation.x = 0.18; // slight angle
          wing.castShadow = true;
          bladeGroup.add(wing);

          // Position blade group vertically at motor housing height
          bladeGroup.position.y = h - canopyH - rodH - motorH / 2;
          group.add(bladeGroup);
        }

        break;
      }

      case 'nightstand': {
        // Cabinet box
        const cabGeo = new THREE.BoxGeometry(w, h * 0.9, d);
        const cabinet = new THREE.Mesh(cabGeo, mainMat);
        cabinet.position.y = (h * 0.9) / 2;
        cabinet.castShadow = true;
        cabinet.receiveShadow = true;
        group.add(cabinet);

        // Drawer dividing lines
        const lineGeo = new THREE.BoxGeometry(w * 0.95, 0.01, 0.01);
        const divider = new THREE.Mesh(lineGeo, metalBlackMat);
        divider.position.set(0, h * 0.45, d / 2 + 0.005);
        group.add(divider);

        // Handles
        const handleGeo = new THREE.CylinderGeometry(0.01, 0.01, w * 0.2, 8);
        const handle1 = new THREE.Mesh(handleGeo, goldMat);
        handle1.rotation.z = Math.PI / 2;
        handle1.position.set(0, h * 0.65, d / 2 + 0.01);
        handle1.castShadow = true;
        group.add(handle1);

        const handle2 = handle1.clone();
        handle2.position.y = h * 0.25;
        group.add(handle2);

        // Small tabletop lamp on top
        const lampGroup = new THREE.Group();
        lampGroup.position.set(0, h * 0.9, 0);

        // Lamp base
        const lampBaseGeo = new THREE.CylinderGeometry(w * 0.15, w * 0.15, 0.02, 16);
        const lampBase = new THREE.Mesh(lampBaseGeo, goldMat);
        lampBase.position.y = 0.01;
        lampBase.castShadow = true;
        lampGroup.add(lampBase);

        // Lamp rod
        const lampRodGeo = new THREE.CylinderGeometry(0.008, 0.008, h * 0.4, 8);
        const lampRod = new THREE.Mesh(lampRodGeo, goldMat);
        lampRod.position.y = h * 0.2;
        lampRod.castShadow = true;
        lampGroup.add(lampRod);

        // Lamp shade
        const shadeGeo = new THREE.CylinderGeometry(w * 0.18, w * 0.22, h * 0.3, 16);
        const shadeMat = new THREE.MeshStandardMaterial({
          color: 0xffffff,
          emissive: lightingPreset === 'night' ? 0xfff3cc : 0x000000,
          emissiveIntensity: lightingPreset === 'night' ? 0.8 : 0,
          roughness: 0.9,
        });
        const lampShade = new THREE.Mesh(shadeGeo, shadeMat);
        lampShade.position.y = h * 0.35;
        lampShade.castShadow = true;
        lampGroup.add(lampShade);

        // Point Light inside (only at night)
        if (lightingPreset === 'night') {
          const lampLight = new THREE.PointLight(0xffecc2, 1.2, 3);
          lampLight.position.set(0, h * 0.35, 0);
          lampLight.castShadow = true;
          lampLight.shadow.bias = -0.002;
          lampGroup.add(lampLight);
          pointLightsRef.current.push(lampLight);
        }

        group.add(lampGroup);
        break;
      }

      case 'desk': {
        const topH = 0.04;
        // Wooden tabletop
        const topGeo = new THREE.BoxGeometry(w, topH, d);
        const topMesh = new THREE.Mesh(topGeo, mainMat);
        topMesh.position.y = h - topH / 2;
        topMesh.castShadow = true;
        topMesh.receiveShadow = true;
        group.add(topMesh);

        // Drawer cabinet under desk (one side, let's say left)
        const cabW = w * 0.28;
        const cabH = h - topH - 0.05;
        const cabD = d * 0.9;
        const cabGeo = new THREE.BoxGeometry(cabW, cabH, cabD);
        const cabMesh = new THREE.Mesh(cabGeo, woodDarkMat);
        cabMesh.position.set(-w / 2 + cabW / 2 + 0.05, cabH / 2, 0);
        cabMesh.castShadow = true;
        group.add(cabMesh);

        // Leg cylinders
        const legR = 0.02;
        const legH = h - topH;
        const legGeo = new THREE.CylinderGeometry(legR, legR, legH, 12);

        // Right legs
        const rightFrontLeg = new THREE.Mesh(legGeo, metalBlackMat);
        rightFrontLeg.position.set(w / 2 - 0.04, legH / 2, d / 2 - 0.04);
        rightFrontLeg.castShadow = true;
        group.add(rightFrontLeg);

        const rightBackLeg = new THREE.Mesh(legGeo, metalBlackMat);
        rightBackLeg.position.set(w / 2 - 0.04, legH / 2, -d / 2 + 0.04);
        rightBackLeg.castShadow = true;
        group.add(rightBackLeg);

        // Left back leg (behind the drawer cabinet for stability, optional)
        const leftBackLeg = new THREE.Mesh(legGeo, metalBlackMat);
        leftBackLeg.position.set(-w / 2 + 0.04, legH / 2, -d / 2 + 0.04);
        leftBackLeg.castShadow = true;
        group.add(leftBackLeg);

        // Add mock laptop on the desk
        const laptopGroup = new THREE.Group();
        laptopGroup.position.set(w * 0.1, h, -0.05);
        laptopGroup.rotation.y = -Math.PI / 12;

        const baseLGeo = new THREE.BoxGeometry(0.25, 0.01, 0.18);
        const baseL = new THREE.Mesh(baseLGeo, metalBlackMat);
        baseL.position.y = 0.005;
        laptopGroup.add(baseL);

        const screenLGeo = new THREE.BoxGeometry(0.25, 0.18, 0.008);
        const screenL = new THREE.Mesh(screenLGeo, metalBlackMat);
        screenL.position.set(0, 0.09, -0.09);
        screenL.rotation.x = -Math.PI / 6; // opened screen
        laptopGroup.add(screenL);

        // screen glow light emissive face
        const glowGeo = new THREE.PlaneGeometry(0.23, 0.16);
        const glowMat = new THREE.MeshStandardMaterial({
          color: 0xaaccff,
          emissive: lightingPreset === 'night' ? 0x99bbff : 0x000000,
          emissiveIntensity: lightingPreset === 'night' ? 0.6 : 0,
        });
        const glow = new THREE.Mesh(glowGeo, glowMat);
        glow.position.set(0, 0.09, -0.082);
        glow.rotation.x = -Math.PI / 6;
        laptopGroup.add(glow);

        group.add(laptopGroup);
        break;
      }

      case 'chair': {
        // Seat cushion
        const seatH = h * 0.55;
        const seatD = d;
        const seatW = w;
        const seatGeo = new THREE.BoxGeometry(seatW, 0.05, seatD);
        const seatMesh = new THREE.Mesh(seatGeo, fabricMat);
        seatMesh.position.y = seatH;
        seatMesh.castShadow = true;
        seatMesh.receiveShadow = true;
        group.add(seatMesh);

        // Chair legs (4 black metal)
        const legH = seatH;
        const legGeo = new THREE.CylinderGeometry(0.012, 0.008, legH, 8);
        const legPositions = [
          [-seatW / 2 + 0.03, -seatD / 2 + 0.03],
          [seatW / 2 - 0.03, -seatD / 2 + 0.03],
          [-seatW / 2 + 0.03, seatD / 2 - 0.03],
          [seatW / 2 - 0.03, seatD / 2 - 0.03],
        ];
        legPositions.forEach(([xPos, zPos]) => {
          const leg = new THREE.Mesh(legGeo, metalBlackMat);
          leg.position.set(xPos, legH / 2, zPos);
          // slight splay
          leg.rotation.z = xPos < 0 ? 0.05 : -0.05;
          leg.rotation.x = zPos < 0 ? -0.05 : 0.05;
          leg.castShadow = true;
          group.add(leg);
        });

        // Backrest (wood and poles)
        const backH = h - seatH;
        const backW = seatW;
        const backGeo = new THREE.BoxGeometry(backW, backH, 0.03);
        const backrest = new THREE.Mesh(backGeo, mainMat);
        backrest.position.set(0, seatH + backH / 2, -seatD / 2 + 0.015);
        backrest.castShadow = true;
        group.add(backrest);
        break;
      }

      case 'sofa': {
        // Main bottom seat cushion
        const baseH = h * 0.25;
        const cushionH = h * 0.25;
        const seatGeo = new THREE.BoxGeometry(w, cushionH, d * 0.95);
        const seat = new THREE.Mesh(seatGeo, mainMat);
        seat.position.y = baseH + cushionH / 2;
        seat.castShadow = true;
        seat.receiveShadow = true;
        group.add(seat);

        // Sofa base frame (wood legs)
        const baseGeo = new THREE.BoxGeometry(w * 0.98, baseH, d * 0.9);
        const base = new THREE.Mesh(baseGeo, woodDarkMat);
        base.position.y = baseH / 2;
        base.castShadow = true;
        group.add(base);

        // Backrest
        const backW = w;
        const backD = d * 0.25;
        const backH = h - baseH;
        const backGeo = new THREE.BoxGeometry(backW, backH, backD);
        const backrest = new THREE.Mesh(backGeo, mainMat);
        backrest.position.set(0, baseH + backH / 2, -d / 2 + backD / 2);
        backrest.castShadow = true;
        group.add(backrest);

        // Armrests (Left & Right)
        const armW = w * 0.15;
        const armH = h * 0.65 - baseH;
        const armD = d * 0.75;
        const armGeo = new THREE.BoxGeometry(armW, armH, armD);

        const leftArm = new THREE.Mesh(armGeo, mainMat);
        leftArm.position.set(-w / 2 + armW / 2, baseH + armH / 2, d / 2 - armD / 2 - 0.05);
        leftArm.castShadow = true;
        group.add(leftArm);

        const rightArm = new THREE.Mesh(armGeo, mainMat);
        rightArm.position.set(w / 2 - armW / 2, baseH + armH / 2, d / 2 - armD / 2 - 0.05);
        rightArm.castShadow = true;
        group.add(rightArm);
        break;
      }

      case 'rug': {
        // Thin plane on floor
        const rugGeo = new THREE.BoxGeometry(w, 0.005, d);
        const rugMat = new THREE.MeshStandardMaterial({
          color: new THREE.Color(item.color),
          roughness: 1.0,
          bumpScale: 0.005,
        });
        const rugMesh = new THREE.Mesh(rugGeo, rugMat);
        rugMesh.position.y = 0.0025; // slightly above floor to prevent z-fighting
        rugMesh.receiveShadow = true;
        group.add(rugMesh);

        // Add geometric pattern borders
        const borderGeo = new THREE.BoxGeometry(w * 0.96, 0.006, d * 0.96);
        const borderMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1.0 });
        const border = new THREE.Mesh(borderGeo, borderMat);
        border.position.y = 0.0028;
        border.receiveShadow = true;
        group.add(border);
        break;
      }

      case 'plant': {
        // Plant Pot
        const potH = h * 0.3;
        const potR = w * 0.4;
        const potGeo = new THREE.CylinderGeometry(potR, potR * 0.7, potH, 16);
        const potMat = new THREE.MeshStandardMaterial({ color: 0xf5f5f5, roughness: 0.3 }); // ceramic white
        const pot = new THREE.Mesh(potGeo, potMat);
        pot.position.y = potH / 2;
        pot.castShadow = true;
        pot.receiveShadow = true;
        group.add(pot);

        // Soil
        const soilGeo = new THREE.CylinderGeometry(potR * 0.95, potR * 0.95, 0.01, 16);
        const soilMat = new THREE.MeshStandardMaterial({ color: 0x4a2e1b, roughness: 1.0 });
        const soil = new THREE.Mesh(soilGeo, soilMat);
        soil.position.y = potH - 0.005;
        group.add(soil);

        // Plant stems & leaves (using curved discs and tubes)
        const plantH = h - potH;
        const plantGroup = new THREE.Group();
        plantGroup.position.y = potH;

        const leafMat = new THREE.MeshStandardMaterial({ color: 0x224d17, roughness: 0.9 });
        const stemMat = new THREE.MeshStandardMaterial({ color: 0x447c2b, roughness: 0.8 });

        // Stems branching
        const stemGeo = new THREE.CylinderGeometry(0.01, 0.008, plantH, 8);
        for (let i = 0; i < 4; i++) {
          const stem = new THREE.Mesh(stemGeo, stemMat);
          stem.position.y = plantH / 2;
          stem.rotation.z = (Math.random() - 0.5) * 0.4;
          stem.rotation.x = (Math.random() - 0.5) * 0.4;
          stem.castShadow = true;

          // Leaves along the stem
          const leafGeo = new THREE.SphereGeometry(0.12, 8, 8);
          leafGeo.scale(1, 0.1, 2); // stretch to make a leaf shape
          for (let j = 0; j < 5; j++) {
            const leaf = new THREE.Mesh(leafGeo, leafMat);
            leaf.position.y = (j / 5) * plantH - plantH / 2 + 0.1;
            leaf.rotation.x = Math.random() * Math.PI;
            leaf.rotation.y = Math.random() * Math.PI;
            leaf.castShadow = true;
            stem.add(leaf);
          }
          plantGroup.add(stem);
        }
        group.add(plantGroup);
        break;
      }

      case 'lamp': {
        // Floor lamp
        const baseH = 0.02;
        const baseR = w * 0.4;
        // Base disk
        const baseGeo = new THREE.CylinderGeometry(baseR, baseR, baseH, 16);
        const base = new THREE.Mesh(baseGeo, metalBlackMat);
        base.position.y = baseH / 2;
        base.castShadow = true;
        group.add(base);

        // Stand rod
        const poleH = h * 0.75;
        const poleGeo = new THREE.CylinderGeometry(0.01, 0.01, poleH, 8);
        const pole = new THREE.Mesh(poleGeo, metalBlackMat);
        pole.position.y = baseH + poleH / 2;
        pole.castShadow = true;
        group.add(pole);

        // Lamp Shade
        const shadeH = h * 0.22;
        const shadeR = w * 0.45;
        const shadeGeo = new THREE.CylinderGeometry(shadeR * 0.8, shadeR, shadeH, 16);
        const shadeMat = new THREE.MeshStandardMaterial({
          color: 0xefebd5,
          emissive: lightingPreset === 'night' ? 0xffecc2 : 0x000000,
          emissiveIntensity: lightingPreset === 'night' ? 1.0 : 0,
          roughness: 0.9,
        });
        const shade = new THREE.Mesh(shadeGeo, shadeMat);
        shade.position.y = baseH + poleH + shadeH / 2;
        shade.castShadow = true;
        group.add(shade);

        // Inside glowing bulb (light source)
        if (lightingPreset === 'night') {
          const bulbGeo = new THREE.SphereGeometry(0.05, 8, 8);
          const bulbMat = new THREE.MeshBasicMaterial({ color: 0xfff7d1 });
          const bulb = new THREE.Mesh(bulbGeo, bulbMat);
          bulb.position.y = baseH + poleH + shadeH / 2;
          group.add(bulb);

          // Floor lamp light - shines down (SpotLight) or pointlight
          const lampLight = new THREE.PointLight(0xffdf9e, 1.8, 5);
          lampLight.position.set(0, baseH + poleH + shadeH / 2, 0);
          lampLight.castShadow = true;
          lampLight.shadow.bias = -0.002;
          group.add(lampLight);
          pointLightsRef.current.push(lampLight);
        }
        break;
      }

      case 'bookcase': {
        // Cabinet back and sides
        const backGeo = new THREE.BoxGeometry(w, h, 0.02);
        const back = new THREE.Mesh(backGeo, mainMat);
        back.position.set(0, h / 2, -d / 2 + 0.01);
        back.castShadow = true;
        group.add(back);

        const sideW = 0.02;
        const sideGeo = new THREE.BoxGeometry(sideW, h, d);

        const leftSide = new THREE.Mesh(sideGeo, mainMat);
        leftSide.position.set(-w / 2 + sideW / 2, h / 2, 0);
        leftSide.castShadow = true;
        group.add(leftSide);

        const rightSide = new THREE.Mesh(sideGeo, mainMat);
        rightSide.position.set(w / 2 - sideW / 2, h / 2, 0);
        rightSide.castShadow = true;
        group.add(rightSide);

        // Shelves
        const shelfNum = 4;
        const shelfH = 0.02;
        const shelfGeo = new THREE.BoxGeometry(w - sideW * 2, shelfH, d * 0.95);
        const shelfYPositions = [0.05, h * 0.28, h * 0.52, h * 0.76, h * 0.96];

        shelfYPositions.forEach((yPos) => {
          const shelf = new THREE.Mesh(shelfGeo, mainMat);
          shelf.position.set(0, yPos, 0.01);
          shelf.castShadow = true;
          shelf.receiveShadow = true;
          group.add(shelf);
        });

        // Add colored books procedurally
        const bookColors = [0x9e3a3a, 0x3a5b9e, 0x3a9e5b, 0xaf9d31, 0x813a9e, 0xe59866, 0x566573];
        for (let s = 0; s < shelfYPositions.length - 1; s++) {
          const shelfY = shelfYPositions[s] + shelfH;
          const nextShelfY = shelfYPositions[s + 1];
          const maxBookH = (nextShelfY - shelfY) * 0.8;

          let currentX = -w / 2 + sideW + 0.05;
          const endX = w / 2 - sideW - 0.05;

          while (currentX < endX) {
            const bookW = 0.02 + Math.random() * 0.03;
            if (currentX + bookW > endX) break;

            // Decide to place a book or a gap
            if (Math.random() > 0.3) {
              const bookH = maxBookH * (0.7 + Math.random() * 0.3);
              const bookD = d * (0.6 + Math.random() * 0.35);
              const bookGeo = new THREE.BoxGeometry(bookW, bookH, bookD);
              const bookMat = new THREE.MeshStandardMaterial({
                color: bookColors[Math.floor(Math.random() * bookColors.length)],
                roughness: 0.8,
              });
              const book = new THREE.Mesh(bookGeo, bookMat);
              book.position.set(currentX + bookW / 2, shelfY + bookH / 2, -d / 2 + 0.02 + bookD / 2);
              // slight lean occasionally
              if (Math.random() > 0.8) {
                book.rotation.z = (Math.random() - 0.5) * 0.2;
              }
              book.castShadow = true;
              group.add(book);
            }
            currentX += bookW + 0.01 + Math.random() * 0.03;
          }
        }
        break;
      }

      case 'ac_indoor': {
        // Main body of AC unit
        const bodyGeo = new THREE.BoxGeometry(w, h, d);
        const bodyMesh = new THREE.Mesh(bodyGeo, mainMat);
        bodyMesh.position.y = h / 2;
        bodyMesh.castShadow = true;
        bodyMesh.receiveShadow = true;
        group.add(bodyMesh);

        // Lower louver / air outlet flap (horizontal slit at bottom front)
        const ventW = w * 0.9;
        const ventH = h * 0.12;
        const ventD = 0.01;
        const ventGeo = new THREE.BoxGeometry(ventW, ventH, ventD);
        const ventMesh = new THREE.Mesh(ventGeo, metalBlackMat);
        ventMesh.position.set(0, h * 0.15, d / 2 + 0.002);
        ventMesh.rotation.x = Math.PI / 12;
        group.add(ventMesh);

        // LED digital display on the right front side (indicating 26°C state)
        const ledW = w * 0.08;
        const ledH = h * 0.15;
        const ledD = 0.005;
        const ledGeo = new THREE.BoxGeometry(ledW, ledH, ledD);
        const ledMat = new THREE.MeshStandardMaterial({
          color: 0x33ff33,
          emissive: 0x22aa22,
          emissiveIntensity: 0.8,
        });
        const ledMesh = new THREE.Mesh(ledGeo, ledMat);
        ledMesh.position.set(w * 0.3, h * 0.5, d / 2 + 0.003);
        group.add(ledMesh);

        // Decorative horizontal accent strip on front
        const stripW = w;
        const stripH = 0.008;
        const stripD = 0.005;
        const stripGeo = new THREE.BoxGeometry(stripW, stripH, stripD);
        const stripMesh = new THREE.Mesh(stripGeo, goldMat);
        stripMesh.position.set(0, h * 0.7, d / 2 + 0.002);
        group.add(stripMesh);
        break;
      }

      case 'student_desk': {
        // Table top (0.72m from ground)
        const tableTopY = 0.72;
        const topH = 0.03;
        const topGeo = new THREE.BoxGeometry(w, topH, d);
        // Table top material: use mainMat (which is item.color = beech wood)
        const topMesh = new THREE.Mesh(topGeo, mainMat);
        topMesh.position.y = tableTopY - topH / 2;
        topMesh.castShadow = true;
        topMesh.receiveShadow = true;
        group.add(topMesh);

        // Under-desk Drawer Box (white base with wooden drawer front)
        const drawerW = w * 0.85;
        const drawerH = 0.10;
        const drawerD = d * 0.8;
        const drawerGeo = new THREE.BoxGeometry(drawerW, drawerH, drawerD);
        const drawerMesh = new THREE.Mesh(drawerGeo, whiteMat);
        drawerMesh.position.set(0, tableTopY - topH - drawerH / 2, -d * 0.05);
        drawerMesh.castShadow = true;
        group.add(drawerMesh);

        // Drawer Front plate (beech wood colored accent)
        const frontH = drawerH * 0.9;
        const frontD = 0.015;
        const frontGeo = new THREE.BoxGeometry(drawerW * 0.95, frontH, frontD);
        const frontMesh = new THREE.Mesh(frontGeo, mainMat);
        // position slightly forward on Z
        frontMesh.position.set(0, tableTopY - topH - drawerH / 2, -d * 0.05 + drawerD / 2 + 0.005);
        frontMesh.castShadow = true;
        group.add(frontMesh);

        // Legs (left and right side frames)
        // Feet on floor
        const footW = 0.06;
        const footH = 0.04;
        const footD = d;
        const footGeo = new THREE.BoxGeometry(footW, footH, footD);
        
        const leftFoot = new THREE.Mesh(footGeo, whiteMat);
        leftFoot.position.set(-w / 2 + 0.08, footH / 2, 0);
        leftFoot.castShadow = true;
        group.add(leftFoot);

        const rightFoot = new THREE.Mesh(footGeo, whiteMat);
        rightFoot.position.set(w / 2 - 0.08, footH / 2, 0);
        rightFoot.castShadow = true;
        group.add(rightFoot);

        // Vertical columns
        const colW = 0.05;
        const colH = tableTopY - topH - drawerH;
        const colD = 0.08;
        const colGeo = new THREE.BoxGeometry(colW, colH, colD);

        const leftCol = new THREE.Mesh(colGeo, whiteMat);
        leftCol.position.set(-w / 2 + 0.08, footH + colH / 2, 0);
        leftCol.castShadow = true;
        group.add(leftCol);

        const rightCol = new THREE.Mesh(colGeo, whiteMat);
        rightCol.position.set(w / 2 - 0.08, footH + colH / 2, 0);
        rightCol.castShadow = true;
        group.add(rightCol);

        // Height adjustment hand crank on left side
        const crankGeo = new THREE.CylinderGeometry(0.01, 0.01, 0.08, 8);
        const crank = new THREE.Mesh(crankGeo, metalBlackMat);
        crank.rotation.z = Math.PI / 2;
        crank.position.set(-w / 2 + 0.03, tableTopY - topH - 0.05, 0);
        group.add(crank);

        // Bookshelf (Upper part, starts from tableTopY to h)
        const shelfTotalH = h - tableTopY;
        const shelfBackD = 0.015;
        // White backing board
        const shelfBackGeo = new THREE.BoxGeometry(w, shelfTotalH, shelfBackD);
        const shelfBack = new THREE.Mesh(shelfBackGeo, whiteMat);
        shelfBack.position.set(0, tableTopY + shelfTotalH / 2, -d / 2 + shelfBackD / 2 + 0.01);
        shelfBack.castShadow = true;
        group.add(shelfBack);

        // Wooden outer side panels
        const panelW = 0.02;
        const panelH = shelfTotalH;
        const panelD = d * 0.45;
        const panelGeo = new THREE.BoxGeometry(panelW, panelH, panelD);

        const leftPanel = new THREE.Mesh(panelGeo, mainMat);
        leftPanel.position.set(-w / 2 + panelW / 2, tableTopY + shelfTotalH / 2, -d / 2 + panelD / 2);
        leftPanel.castShadow = true;
        group.add(leftPanel);

        const rightPanel = new THREE.Mesh(panelGeo, mainMat);
        rightPanel.position.set(w / 2 - panelW / 2, tableTopY + shelfTotalH / 2, -d / 2 + panelD / 2);
        rightPanel.castShadow = true;
        group.add(rightPanel);

        // Top horizontal shelf board (wooden)
        const topShelfH = 0.02;
        const topShelfD = panelD * 0.95;
        const topShelfGeo = new THREE.BoxGeometry(w - panelW * 2, topShelfH, topShelfD);
        const topShelf = new THREE.Mesh(topShelfGeo, mainMat);
        topShelf.position.set(0, h - topShelfH / 2, -d / 2 + topShelfD / 2 + 0.01);
        topShelf.castShadow = true;
        group.add(topShelf);

        // Middle horizontal partition (beech wood)
        const midShelfY = tableTopY + shelfTotalH * 0.4;
        const midShelfGeo = new THREE.BoxGeometry(w - panelW * 2, topShelfH, topShelfD);
        const midShelf = new THREE.Mesh(midShelfGeo, mainMat);
        midShelf.position.set(0, midShelfY, -d / 2 + topShelfD / 2 + 0.01);
        midShelf.castShadow = true;
        group.add(midShelf);

        // Vertical separators (white partitions) inside bookshelf
        const divH = shelfTotalH * 0.35;
        const divGeo = new THREE.BoxGeometry(0.015, divH, topShelfD);
        
        const sepLeft = new THREE.Mesh(divGeo, whiteMat);
        sepLeft.position.set(-w * 0.15, tableTopY + divH / 2 + 0.02, -d / 2 + topShelfD / 2 + 0.01);
        sepLeft.castShadow = true;
        group.add(sepLeft);

        const sepRightMesh = new THREE.Mesh(divGeo, whiteMat);
        sepRightMesh.position.set(w * 0.20, tableTopY + divH / 2 + 0.02, -d / 2 + topShelfD / 2 + 0.01);
        sepRightMesh.castShadow = true;
        group.add(sepRightMesh);

        // Add standing mock books and accessories to bookshelf
        const bookColors = [0x5dade2, 0xaaf0d1, 0xf9e79f, 0xeb984e, 0xaf7ac5];
        const numBooks = 6;
        for (let i = 0; i < numBooks; i++) {
          const bookW = 0.025;
          const bookH = 0.18 + Math.random() * 0.05;
          const bookD = 0.16;
          const bGeo = new THREE.BoxGeometry(bookW, bookH, bookD);
          const bMat = new THREE.MeshStandardMaterial({
            color: bookColors[i % bookColors.length],
            roughness: 0.8,
          });
          const bookMesh = new THREE.Mesh(bGeo, bMat);
          bookMesh.position.set(
            w * 0.02 + i * 0.028,
            tableTopY + bookH / 2 + 0.01,
            -d / 2 + bookD / 2 + 0.02
          );
          bookMesh.castShadow = true;
          group.add(bookMesh);
        }

        // Standing green tree decorative toy on top shelf
        const toyStemGeo = new THREE.CylinderGeometry(0.008, 0.008, 0.04, 8);
        const toyStem = new THREE.Mesh(toyStemGeo, woodDarkMat);
        toyStem.position.set(-w * 0.3, h + 0.02, -d / 3);
        group.add(toyStem);

        const toyConeGeo = new THREE.ConeGeometry(0.04, 0.1, 12);
        const toyConeMat = new THREE.MeshStandardMaterial({ color: 0x27ae60, roughness: 0.9 });
        const toyCone = new THREE.Mesh(toyConeGeo, toyConeMat);
        toyCone.position.set(-w * 0.3, h + 0.08, -d / 3);
        toyCone.castShadow = true;
        group.add(toyCone);

        break;
      }

      case 'student_chair': {
        // Seat Cushion (adjustable 44-57.5 cm, default 0.48m height)
        const seatY = 0.48;
        const seatW = w * 0.88;
        const seatD = d * 0.88;
        const seatH = 0.06;
        
        // Rounded box for seat cushion (orange/pink cushion)
        const seatGeo = new THREE.BoxGeometry(seatW, seatH, seatD);
        const seatMesh = new THREE.Mesh(seatGeo, mainMat); // mainMat uses item.color which is study orange
        seatMesh.position.y = seatY - seatH / 2;
        seatMesh.castShadow = true;
        seatMesh.receiveShadow = true;
        group.add(seatMesh);

        // White plastic tray/base under cushion
        const baseGeo = new THREE.BoxGeometry(seatW * 1.02, 0.04, seatD * 1.02);
        const baseMesh = new THREE.Mesh(baseGeo, whiteMat);
        baseMesh.position.y = seatY - seatH - 0.02;
        baseMesh.castShadow = true;
        group.add(baseMesh);

        // Slanted white structural four legs
        const legR = 0.022;
        const legH = seatY - seatH - 0.04;
        const legGeo = new THREE.CylinderGeometry(legR * 0.8, legR, legH, 12);

        // Slanted angle legs
        const offsets = [
          { x: -w * 0.38, z: d * 0.38 },
          { x: w * 0.38, z: d * 0.38 },
          { x: -w * 0.38, z: -d * 0.38 },
          { x: w * 0.38, z: -d * 0.38 },
        ];

        offsets.forEach((offset) => {
          const leg = new THREE.Mesh(legGeo, whiteMat);
          leg.position.set(offset.x, legH / 2, offset.z);
          
          // Slighting angling legs outwards
          leg.rotation.z = offset.x < 0 ? -Math.PI / 24 : Math.PI / 24;
          leg.rotation.x = offset.z < 0 ? -Math.PI / 24 : Math.PI / 24;
          
          leg.castShadow = true;
          group.add(leg);

          // Dark grey wheels / casters at foot of each leg
          const wheelGeo = new THREE.SphereGeometry(0.025, 8, 8);
          const wheelMat = new THREE.MeshStandardMaterial({ color: 0x333333, roughness: 0.8 });
          const wheel = new THREE.Mesh(wheelGeo, wheelMat);
          wheel.position.set(offset.x * 1.08, 0.025, offset.z * 1.08);
          wheel.castShadow = true;
          group.add(wheel);
        });

        // Horizontal H-frame connecting legs for strength
        const barGeo = new THREE.CylinderGeometry(0.012, 0.012, w * 0.76, 8);
        const leftRightBar1 = new THREE.Mesh(barGeo, whiteMat);
        leftRightBar1.rotation.z = Math.PI / 2;
        leftRightBar1.position.set(0, legH * 0.4, d * 0.3);
        group.add(leftRightBar1);

        const leftRightBar2 = leftRightBar1.clone();
        leftRightBar2.position.set(0, legH * 0.4, -d * 0.3);
        group.add(leftRightBar2);

        // Footrest Pedal in front (grey, height 16-30cm, default 0.20m)
        const pedalY = 0.20;
        const pedalW = w * 0.55;
        const pedalH = 0.025;
        const pedalD = d * 0.22;
        const pedalGeo = new THREE.BoxGeometry(pedalW, pedalH, pedalD);
        const pedalMat = new THREE.MeshStandardMaterial({ color: 0x95a5a6, roughness: 0.9 });
        const pedal = new THREE.Mesh(pedalGeo, pedalMat);
        pedal.position.set(0, pedalY, d * 0.32);
        pedal.castShadow = true;
        group.add(pedal);

        // Pedal dual-support rods
        const rodGeo = new THREE.CylinderGeometry(0.01, 0.01, pedalY - 0.02, 8);
        const leftRod = new THREE.Mesh(rodGeo, whiteMat);
        leftRod.position.set(-pedalW * 0.35, pedalY / 2, d * 0.32);
        group.add(leftRod);

        const rightRod = leftRod.clone();
        rightRod.position.set(pedalW * 0.35, pedalY / 2, d * 0.32);
        group.add(rightRod);

        // Ergonomic Armrests (Left & Right)
        const armY = seatY + 0.16;
        const armW = 0.045;
        const armH = 0.02;
        const armD = d * 0.55;
        const armGeo = new THREE.BoxGeometry(armW, armH, armD);
        const armrestMat = new THREE.MeshStandardMaterial({ color: 0xbdc3c7, roughness: 0.8 }); // Light grey armrest pad

        // Left armrest
        const leftArmPad = new THREE.Mesh(armGeo, armrestMat);
        leftArmPad.position.set(-w / 2 + armW / 2 + 0.02, armY, -0.02);
        leftArmPad.castShadow = true;
        group.add(leftArmPad);

        const armSupportGeo = new THREE.CylinderGeometry(0.015, 0.018, 0.16, 8);
        const leftArmSupport = new THREE.Mesh(armSupportGeo, whiteMat);
        leftArmSupport.position.set(-w / 2 + armW / 2 + 0.02, armY - 0.08, 0);
        leftArmSupport.castShadow = true;
        group.add(leftArmSupport);

        // Right armrest
        const rightArmPad = new THREE.Mesh(armGeo, armrestMat);
        rightArmPad.position.set(w / 2 - armW / 2 - 0.02, armY, -0.02);
        rightArmPad.castShadow = true;
        group.add(rightArmPad);

        const rightArmSupport = leftArmSupport.clone();
        rightArmSupport.position.set(w / 2 - armW / 2 - 0.02, armY - 0.08, 0);
        group.add(rightArmSupport);

        // Split Ergonomic Backrest Support (curved spine from back base)
        const spineGeo = new THREE.BoxGeometry(0.05, h - seatY - 0.1, 0.03);
        const spine = new THREE.Mesh(spineGeo, whiteMat);
        spine.position.set(0, seatY + (h - seatY - 0.1) / 2, -d / 2 + 0.06);
        spine.rotation.x = -Math.PI / 36; // slight lean
        spine.castShadow = true;
        group.add(spine);

        // Dual split backrest leaves
        const backLeafW = w * 0.38;
        const backLeafH = (h - seatY) * 0.65;
        const backLeafD = 0.04;
        const backLeafGeo = new THREE.BoxGeometry(backLeafW, backLeafH, backLeafD);
        
        // Backrest leaves material: match cushion color
        const leftBackLeaf = new THREE.Mesh(backLeafGeo, mainMat);
        leftBackLeaf.position.set(-backLeafW / 2 - 0.01, h - backLeafH / 2 - 0.02, -d / 2 + 0.08);
        leftBackLeaf.rotation.y = Math.PI / 18; // angled inward
        leftBackLeaf.castShadow = true;
        group.add(leftBackLeaf);

        const rightBackLeaf = new THREE.Mesh(backLeafGeo, mainMat);
        rightBackLeaf.position.set(backLeafW / 2 + 0.01, h - backLeafH / 2 - 0.02, -d / 2 + 0.08);
        rightBackLeaf.rotation.y = -Math.PI / 18; // angled inward
        rightBackLeaf.castShadow = true;
        group.add(rightBackLeaf);

        break;
      }
    }

    // Set position and rotation
    group.position.set(item.x, item.y, item.z);
    group.rotation.y = item.rotation;

    // Apply scaling based on custom dimension sliders
    // Standard scale is 1, 1, 1 since geometries are built to match item.width, item.depth, item.height
    // Any change to dimensions requires rebuilding OR scaling. Here we build meshes with default dimensions,
    // so we scale them relative to default:
    // Actually, in our State, we can pass width/depth/height directly and recreate or scale.
    // If we scale: we scale relative to default preset dimensions!
    // This is clean and robust. Let's do that!

    return group;
  };

  // Setup Three.js environment
  useEffect(() => {
    if (!canvasRef.current || !containerRef.current) return;

    // SCENE
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xf3f4f6); // clean light grey background
    sceneRef.current = scene;

    // CAMERA
    const width = containerRef.current.clientWidth;
    const height = containerRef.current.clientHeight;
    const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 100);
    camera.position.set(4, 5, 5); // perfect 3/4 isometric perspective
    cameraRef.current = camera;

    // RENDERER
    const renderer = new THREE.WebGLRenderer({
      canvas: canvasRef.current,
      antialias: true,
      preserveDrawingBuffer: true, // required for capturing floor plan export
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    rendererRef.current = renderer;

    // CONTROLS
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.05;
    controls.maxPolarAngle = Math.PI / 2 - 0.01; // don't go below floor
    controls.minDistance = 1.5;
    controls.maxDistance = 15;
    controlsRef.current = controls;

    // LIGHTING SETUP
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.6);
    scene.add(ambientLight);

    const hemiLight = new THREE.HemisphereLight(0xffffff, 0x444444, 0.4);
    hemiLight.position.set(0, 20, 0);
    scene.add(hemiLight);
    hemiLightRef.current = hemiLight;

    const dirLight = new THREE.DirectionalLight(0xffffff, 0.8);
    dirLight.position.set(5, 8, -5);
    dirLight.castShadow = true;
    dirLight.shadow.mapSize.width = 2048;
    dirLight.shadow.mapSize.height = 2048;
    dirLight.shadow.camera.near = 0.5;
    dirLight.shadow.camera.far = 25;
    const dSize = 4;
    dirLight.shadow.camera.left = -dSize;
    dirLight.shadow.camera.right = dSize;
    dirLight.shadow.camera.top = dSize;
    dirLight.shadow.camera.bottom = -dSize;
    dirLight.shadow.bias = -0.0005;
    scene.add(dirLight);
    dirLightRef.current = dirLight;

    // ROOM STRUCTURES (Floor, permanent features, wireframe walls)
    buildRoomStructure(scene);

    // GROUP FOR DYNAMIC FURNITURE
    const itemsGroup = new THREE.Group();
    scene.add(itemsGroup);
    itemsGroupRef.current = itemsGroup;

    // ANIMATION LOOP
    let animationFrameId: number;
    const clock = new THREE.Clock();

    const animate = () => {
      animationFrameId = requestAnimationFrame(animate);

      // Smooth door swing animation
      if (doorMeshRef.current) {
        const targetRotation = doorOpenRef.current ? Math.PI / 2 : 0;
        doorMeshRef.current.rotation.y = THREE.MathUtils.lerp(
          doorMeshRef.current.rotation.y,
          targetRotation,
          0.1
        );
      }

      // Keep light helper target aligned or controls updated
      if (controlsRef.current) {
        controlsRef.current.update();
      }

      // Render
      if (rendererRef.current && sceneRef.current && cameraRef.current) {
        rendererRef.current.render(sceneRef.current, cameraRef.current);
      }

      // Update overlaid dimensions based on current item positions
      updateLabels();
    };

    animate();

    // RESIZE OBSERVER
    const resizeObserver = new ResizeObserver((entries) => {
      for (let entry of entries) {
        const { width, height } = entry.contentRect;
        if (rendererRef.current && cameraRef.current) {
          rendererRef.current.setSize(width, height);
          if (cameraRef.current instanceof THREE.PerspectiveCamera) {
            cameraRef.current.aspect = width / height;
            cameraRef.current.updateProjectionMatrix();
          } else if (cameraRef.current instanceof THREE.OrthographicCamera) {
            const aspect = width / height;
            const size = 3;
            cameraRef.current.left = -size * aspect;
            cameraRef.current.right = size * aspect;
            cameraRef.current.top = size;
            cameraRef.current.bottom = -size;
            cameraRef.current.updateProjectionMatrix();
          }
        }
      }
    });

    resizeObserver.observe(containerRef.current);

    // Clean up
    return () => {
      cancelAnimationFrame(animationFrameId);
      resizeObserver.disconnect();
      if (rendererRef.current) {
        rendererRef.current.dispose();
      }
    };
  }, []);

  // Update room building when materials / colors change
  const buildRoomStructure = (scene: THREE.Scene) => {
    // Clean old room assets
    const oldRoom = scene.getObjectByName('room-structure');
    if (oldRoom) scene.remove(oldRoom);

    const roomGroup = new THREE.Group();
    roomGroup.name = 'room-structure';

    // 1. FLOOR (Solid Plane)
    const floorGeo = new THREE.PlaneGeometry(roomConfig.length, roomConfig.width);
    const floorTex = createFloorTexture(floorMaterial);
    const floorMat = new THREE.MeshStandardMaterial({
      map: floorTex,
      roughness: 0.6,
    });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = 0;
    floor.receiveShadow = true;
    roomGroup.add(floor);

    // Floor Baseboard trim (skirting line)
    const skirtHeight = 0.08;
    const skirtThickness = 0.01;
    const skirtMat = new THREE.MeshStandardMaterial({ color: 0xeeeeee, roughness: 0.8 });

    // Left baseboard
    const skirtLGeo = new THREE.BoxGeometry(skirtThickness, skirtHeight, roomConfig.width);
    const skirtL = new THREE.Mesh(skirtLGeo, skirtMat);
    skirtL.position.set(-roomConfig.length / 2 + skirtThickness / 2, skirtHeight / 2, 0);
    roomGroup.add(skirtL);

    // Right baseboard
    const skirtRGeo = new THREE.BoxGeometry(skirtThickness, skirtHeight, roomConfig.width);
    const skirtR = new THREE.Mesh(skirtRGeo, skirtMat);
    skirtR.position.set(roomConfig.length / 2 - skirtThickness / 2, skirtHeight / 2, 0);
    roomGroup.add(skirtR);

    // Glassy semi-transparent walls (dynamic outline bento look)
    const wallThickness = 0.05;
    const wallMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(wallColor),
      transparent: true,
      opacity: 0.2, // very transparent for bento look
      roughness: 0.5,
      side: THREE.DoubleSide,
    });

    const wallLineMat = new THREE.LineBasicMaterial({ color: 0x777777, linewidth: 2 });

    // LEFT WALL (X = -1.65)
    const wallLGeo = new THREE.BoxGeometry(wallThickness, roomConfig.height, roomConfig.width);
    const wallL = new THREE.Mesh(wallLGeo, wallMat);
    wallL.position.set(-roomConfig.length / 2 - wallThickness / 2, roomConfig.height / 2, 0);
    roomGroup.add(wallL);

    const edgesL = new THREE.EdgesGeometry(wallLGeo);
    const lineL = new THREE.LineSegments(edgesL, wallLineMat);
    lineL.position.copy(wallL.position);
    roomGroup.add(lineL);

    // RIGHT WALL (X = +1.65)
    const wallRGeo = new THREE.BoxGeometry(wallThickness, roomConfig.height, roomConfig.width);
    const wallR = new THREE.Mesh(wallRGeo, wallMat);
    wallR.position.set(roomConfig.length / 2 + wallThickness / 2, roomConfig.height / 2, 0);
    roomGroup.add(wallR);

    const edgesR = new THREE.EdgesGeometry(wallRGeo);
    const lineR = new THREE.LineSegments(edgesR, wallLineMat);
    lineR.position.copy(wallR.position);
    roomGroup.add(lineR);

    // FRONT WALL with Bay Window cutout (Z = -1.55)
    // The bay window is in the middle (from X = -1.15 to X = 1.15).
    // So we have left solid wall (X = -1.65 to -1.15, length 0.5m)
    // and right solid wall (X = 1.15 to 1.65, length 0.5m).
    // And a top lintel wall above the window (Y = 2.1 to 2.8).
    const sideWallLen = 0.5;
    const sideWallGeo = new THREE.BoxGeometry(sideWallLen, roomConfig.height, wallThickness);

    // Front Wall Left part
    const wallFL = new THREE.Mesh(sideWallGeo, wallMat);
    wallFL.position.set(-roomConfig.length / 2 + sideWallLen / 2, roomConfig.height / 2, -roomConfig.width / 2 - wallThickness / 2);
    roomGroup.add(wallFL);

    const edgesFL = new THREE.EdgesGeometry(sideWallGeo);
    const lineFL = new THREE.LineSegments(edgesFL, wallLineMat);
    lineFL.position.copy(wallFL.position);
    roomGroup.add(lineFL);

    // Front Wall Right part
    const wallFR = new THREE.Mesh(sideWallGeo, wallMat);
    wallFR.position.set(roomConfig.length / 2 - sideWallLen / 2, roomConfig.height / 2, -roomConfig.width / 2 - wallThickness / 2);
    roomGroup.add(wallFR);

    const edgesFR = new THREE.EdgesGeometry(sideWallGeo);
    const lineFR = new THREE.LineSegments(edgesFR, wallLineMat);
    lineFR.position.copy(wallFR.position);
    roomGroup.add(lineFR);

    // Top Lintel Wall over Bay Window (X = -1.15 to 1.15, Y = 2.1 to 2.8)
    const lintelH = roomConfig.height - 2.1;
    const lintelGeo = new THREE.BoxGeometry(roomConfig.bayWindow.length, lintelH, wallThickness);
    const wallLintel = new THREE.Mesh(lintelGeo, wallMat);
    wallLintel.position.set(0, roomConfig.height - lintelH / 2, -roomConfig.width / 2 - wallThickness / 2);
    roomGroup.add(wallLintel);

    const edgesLintel = new THREE.EdgesGeometry(lintelGeo);
    const lineLintel = new THREE.LineSegments(edgesLintel, wallLineMat);
    lineLintel.position.copy(wallLintel.position);
    roomGroup.add(lineLintel);

    // BAY WINDOW STRUCTURAL EXTRA (extending outward Z = -1.55 to -2.22, L = 2.3)
    const bayGroup = new THREE.Group();
    bayGroup.name = 'bay-window';
    bayGroup.position.set(0, 0, -roomConfig.width / 2);

    // Bay window floor platform (cozy velvet/wood finish)
    const bayPlatH = 0.1; // raised platform 10cm
    const bayFloorGeo = new THREE.BoxGeometry(roomConfig.bayWindow.length, bayPlatH, roomConfig.bayWindow.width);
    const bayFloorMat = new THREE.MeshStandardMaterial({ color: 0xdfd8cb, roughness: 0.9 });
    const bayFloor = new THREE.Mesh(bayFloorGeo, bayFloorMat);
    bayFloor.position.set(0, bayPlatH / 2, -roomConfig.bayWindow.width / 2);
    bayFloor.receiveShadow = true;
    bayGroup.add(bayFloor);

    // Velvet Cushion on top of platform
    const cushGeo = new THREE.BoxGeometry(
      roomConfig.bayWindow.length * 0.98,
      0.08,
      roomConfig.bayWindow.width * 0.96
    );
    const cushMat = new THREE.MeshStandardMaterial({ color: 0xa9c3cb, roughness: 0.95 }); // comfortable dusty blue
    const cushion = new THREE.Mesh(cushGeo, cushMat);
    cushion.position.set(0, bayPlatH + 0.04, -roomConfig.bayWindow.width / 2);
    cushion.castShadow = true;
    cushion.receiveShadow = true;
    bayGroup.add(cushion);

    // Glass panel and frame at the very back (Z = -0.67)
    const glassW = roomConfig.bayWindow.length;
    const glassH = roomConfig.height - bayPlatH;
    const glassGeo = new THREE.PlaneGeometry(glassW, glassH);
    const glassMaterial = new THREE.MeshPhysicalMaterial({
      color: 0xddf5ff,
      transparent: true,
      opacity: 0.35,
      transmission: 0.9,
      roughness: 0.1,
      ior: 1.5,
      side: THREE.DoubleSide,
    });
    const glassWindow = new THREE.Mesh(glassGeo, glassMaterial);
    glassWindow.position.set(0, bayPlatH + glassH / 2, -roomConfig.bayWindow.width);
    bayGroup.add(glassWindow);

    // Black metal framing for floor-to-ceiling glass (落地窗)
    const frameMat = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.5 });
    // Outer Frame columns (left, right, center vertical)
    const colGeo = new THREE.CylinderGeometry(0.015, 0.015, glassH, 8);
    const frameColL = new THREE.Mesh(colGeo, frameMat);
    frameColL.position.set(-glassW / 2, bayPlatH + glassH / 2, -roomConfig.bayWindow.width);
    bayGroup.add(frameColL);

    const frameColR = new THREE.Mesh(colGeo, frameMat);
    frameColR.position.set(glassW / 2, bayPlatH + glassH / 2, -roomConfig.bayWindow.width);
    bayGroup.add(frameColR);

    const frameColC1 = new THREE.Mesh(colGeo, frameMat);
    frameColC1.position.set(-glassW / 6, bayPlatH + glassH / 2, -roomConfig.bayWindow.width);
    bayGroup.add(frameColC1);

    const frameColC2 = new THREE.Mesh(colGeo, frameMat);
    frameColC2.position.set(glassW / 6, bayPlatH + glassH / 2, -roomConfig.bayWindow.width);
    bayGroup.add(frameColC2);

    // Horizontal frame beams (top, bottom, middle)
    const beamGeo = new THREE.BoxGeometry(glassW, 0.03, 0.03);
    const beamBottom = new THREE.Mesh(beamGeo, frameMat);
    beamBottom.position.set(0, bayPlatH + 0.015, -roomConfig.bayWindow.width);
    bayGroup.add(beamBottom);

    const beamTop = new THREE.Mesh(beamGeo, frameMat);
    beamTop.position.set(0, roomConfig.height - 0.015, -roomConfig.bayWindow.width);
    bayGroup.add(beamTop);

    const beamMid = new THREE.Mesh(beamGeo, frameMat);
    beamMid.position.set(0, roomConfig.height * 0.45, -roomConfig.bayWindow.width);
    bayGroup.add(beamMid);

    // Beautiful Curtains (placed inside the room flanking the bay window sides)
    const curtGroup = new THREE.Group();
    const curtR = 0.12;
    const curtH = roomConfig.height - 0.1;
    const curtGeo = new THREE.CylinderGeometry(curtR * 0.3, curtR, curtH, 16, 1, false, 0, Math.PI);
    const curtMat = new THREE.MeshStandardMaterial({ color: 0xded9cf, roughness: 1.0 });

    const curtainL = new THREE.Mesh(curtGeo, curtMat);
    curtainL.position.set(-roomConfig.bayWindow.length / 2 + 0.08, curtH / 2 + 0.05, -0.05);
    curtainL.scale.set(1.5, 1, 1);
    curtainL.castShadow = true;
    curtGroup.add(curtainL);

    const curtainR = new THREE.Mesh(curtGeo, curtMat);
    curtainR.position.set(roomConfig.bayWindow.length / 2 - 0.08, curtH / 2 + 0.05, -0.05);
    curtainR.scale.set(1.5, 1, 1);
    curtainR.rotation.y = Math.PI;
    curtainR.castShadow = true;
    curtGroup.add(curtainR);

    bayGroup.add(curtGroup);
    roomGroup.add(bayGroup);


    // BACK WALL with Wardrobe + Door (Z = +1.55)
    // Doorway frame width: 1.0m, placed from X = -1.65 to -0.65 (no left wall segment)
    // Wardrobe: placed immediately next to door, from X = -0.65 to 1.65 (L = 2.3)
    // Let's build the solid wall segments for the back first:
    // A small wall segment above the door (X = -1.65 to -0.65, Y = 2.1 to 2.8)
    const backLintelH = roomConfig.height - roomConfig.door.height; // 0.7m
    const backLintelW = 1.00; // Door frame opening width (1.0m)
    const backLintelGeo = new THREE.BoxGeometry(backLintelW, backLintelH, wallThickness);
    const backLintel = new THREE.Mesh(backLintelGeo, wallMat);
    backLintel.position.set(
      -roomConfig.length / 2 + backLintelW / 2,
      roomConfig.height - backLintelH / 2,
      roomConfig.width / 2 + wallThickness / 2
    );
    roomGroup.add(backLintel);

    const edgesBL = new THREE.EdgesGeometry(backLintelGeo);
    const lineBL = new THREE.LineSegments(edgesBL, wallLineMat);
    lineBL.position.copy(backLintel.position);
    roomGroup.add(lineBL);

    // Right solid wall segment backing the wardrobe (X = -0.65 to 1.65, L = 2.3m)
    const backWallRightW = 2.30;
    const backWallRightGeo = new THREE.BoxGeometry(backWallRightW, roomConfig.height, wallThickness);
    const backWallRight = new THREE.Mesh(backWallRightGeo, wallMat);
    backWallRight.position.set(
      roomConfig.length / 2 - backWallRightW / 2,
      roomConfig.height / 2,
      roomConfig.width / 2 + wallThickness / 2
    );
    roomGroup.add(backWallRight);

    const edgesBWR = new THREE.EdgesGeometry(backWallRightGeo);
    const lineBWR = new THREE.LineSegments(edgesBWR, wallLineMat);
    lineBWR.position.copy(backWallRight.position);
    roomGroup.add(lineBWR);


    // TALL WALL-ALIGNED WARDROBE (衣柜)
    // L=2.3, Depth=0.6, Height=2.8. Back aligned to Z = +1.55.
    // Right part: Main Sliding Wardrobe (2.0m wide, local X = -0.85 to +1.15).
    // Left part: Rounded Corner Display Shelf unit next to the door (0.3m wide, local X = -1.15 to -0.85).
    const wardW = roomConfig.wardrobe.length; // 2.3
    const wardD = roomConfig.wardrobe.depth;  // 0.6
    const wardH = roomConfig.wardrobe.height; // 2.8
    const shelfW = 0.30;    // Rounded shelf width (made narrower, e.g. 0.30)
    const mainWardW = wardW - shelfW; // Main wardrobe width (2.00)

    const mainWardCenterX = shelfW / 2; // Center of main wardrobe carcass (0.15)
    const cornerDividerX = -wardW / 2 + shelfW; // Location of partition (-0.85)

    const wardrobeGroup = new THREE.Group();
    wardrobeGroup.name = 'wardrobe';
    // Center the whole group on the wardrobe span: starts exactly at X = -0.65m and ends at X = 1.65m
    const wardCenterX = roomConfig.length / 2 - wardW / 2; // 1.65 - 1.15 = 0.50m
    wardrobeGroup.position.set(
      wardCenterX,
      wardH / 2,
      roomConfig.width / 2 - wardD / 2
    );

    // --- PART 1: MAIN WARDROBE CARCASS & SLIDING DOORS ---
    // Wood materials
    const carcassMat = new THREE.MeshStandardMaterial({ color: 0x3d352e, roughness: 0.8 }); // premium dark grey-brown wood texture look
    const woodTrimMat = new THREE.MeshStandardMaterial({ color: 0x8a725d, roughness: 0.7 }); // luxury walnut wood trim
    const goldMatDetail = new THREE.MeshStandardMaterial({ color: 0xd4af37, metalness: 0.8, roughness: 0.2 }); // elegant gold handles
    
    // Main straight carcass body (from local X = -0.85 to X = 1.15, width 2.0)
    const carcassGeo = new THREE.BoxGeometry(mainWardW, wardH, wardD);
    const carcassMesh = new THREE.Mesh(carcassGeo, carcassMat);
    carcassMesh.position.set(mainWardCenterX, 0, 0); // centered at mainWardCenterX
    carcassMesh.castShadow = true;
    carcassMesh.receiveShadow = true;
    wardrobeGroup.add(carcassMesh);

    // Front Sliding Doors (with real 3D overlap, now facing the room/negative Z side)
    // Left Door (placed slightly outer, track offset: Z = -wardD / 2 + 0.01 = -0.29)
    const wardDoorW = mainWardW / 2 + 0.04; // overlapping width (1.04m)
    const wardDoorH = wardH - 0.08;        // height (2.72m)
    const wardDoorT = 0.02;                // thickness
    const wardDoorGeo = new THREE.BoxGeometry(wardDoorW, wardDoorH, wardDoorT);
    const slidingDoorMatL = new THREE.MeshStandardMaterial({ color: 0xf5f3ee, roughness: 0.85 }); // matte cream
    const doorLeft = new THREE.Mesh(wardDoorGeo, slidingDoorMatL);
    doorLeft.position.set(mainWardCenterX - mainWardW / 4 + 0.02, 0, -wardD / 2 + 0.01);
    doorLeft.castShadow = true;
    doorLeft.receiveShadow = true;
    wardrobeGroup.add(doorLeft);

    // Right Door (placed slightly inner, track offset: Z = -wardD / 2 + 0.035 = -0.265)
    const slidingDoorMatR = new THREE.MeshStandardMaterial({ color: 0xeae5d9, roughness: 0.85 }); // slightly darker cream for depth variation
    const doorRight = new THREE.Mesh(wardDoorGeo, slidingDoorMatR);
    doorRight.position.set(mainWardCenterX + mainWardW / 4 - 0.02, 0, -wardD / 2 + 0.035);
    doorRight.castShadow = true;
    doorRight.receiveShadow = true;
    wardrobeGroup.add(doorRight);

    // Trim Top and Bottom for sliding mechanism look
    const trimGeoW = new THREE.BoxGeometry(mainWardW, 0.04, wardD + 0.015);
    const trimTop = new THREE.Mesh(trimGeoW, woodTrimMat);
    trimTop.position.set(mainWardCenterX, wardH / 2 - 0.02, 0.005);
    wardrobeGroup.add(trimTop);

    const trimBot = new THREE.Mesh(trimGeoW, woodTrimMat);
    trimBot.position.set(mainWardCenterX, -wardH / 2 + 0.02, 0.005);
    wardrobeGroup.add(trimBot);

    // Metal handle recesses (sleek vertical gold bars, placed on the front face of doors)
    const handleGeo = new THREE.BoxGeometry(0.015, 0.7, 0.008);
    const handleL = new THREE.Mesh(handleGeo, goldMatDetail);
    handleL.position.set(mainWardCenterX + 0.02, 0, -wardD / 2 - 0.005); // near right edge of outer Left door
    wardrobeGroup.add(handleL);

    const handleR = new THREE.Mesh(handleGeo, goldMatDetail);
    handleR.position.set(mainWardCenterX - 0.02, 0, -wardD / 2 + 0.02); // near left edge of inner Right door
    wardrobeGroup.add(handleR);


    // --- PART 2: ROUNDED CORNER SHELF UNIT NEXT TO THE DOOR ---
    // Left-to-right spans local X = -1.15 to X = -0.85.
    // Corner is at local X = -0.85, local Z = +0.3 (wardD / 2).
    // Curve sweeps from X=-1.15, Z=0.3 to X=-0.85, Z=-0.3.

    // 1. Solid wooden backboard against South Wall (local Z = +0.3)
    const backboardGeo = new THREE.BoxGeometry(shelfW, wardH, 0.018);
    const backboard = new THREE.Mesh(backboardGeo, woodTrimMat);
    backboard.position.set(-wardW / 2 + shelfW / 2, 0, wardD / 2 - 0.009);
    backboard.castShadow = true;
    backboard.receiveShadow = true;
    wardrobeGroup.add(backboard);

    // 2. Vertical partition on the right of corner shelf
    const dividerGeo = new THREE.BoxGeometry(0.018, wardH, wardD - 0.01);
    const divider = new THREE.Mesh(dividerGeo, woodTrimMat);
    divider.position.set(cornerDividerX, 0, -0.005);
    divider.castShadow = true;
    divider.receiveShadow = true;
    wardrobeGroup.add(divider);

    // 3. Three horizontal curved shelves (the 3 layers of display partitions)
    // Cylinder segments with 90 deg slice (3rd quadrant: Math.PI to 1.5 * Math.PI)
    const shelfPlateH = 0.025; // 2.5cm wood thickness
    const shelfGeo3D = new THREE.CylinderGeometry(1, 1, shelfPlateH, 32, 1, false, Math.PI, Math.PI / 2);
    
    // Altitudes of the 3 requested layers:
    // First layer is a platform contacting the ground (Y = -wardH/2 to -wardH/2 + 0.20m)
    // Other two layers are thin shelf boards placed higher up
    const shelfYPositions = [
      -wardH / 2 + 0.10, // Center of the 0.20m high platform
      -0.30,             // Middle shelf board center
       0.75              // Upper shelf board center
    ];

    shelfYPositions.forEach((yPos, index) => {
      let shelfPlate;
      if (index === 0) {
        // Platform touching the ground (height = 0.20m)
        const platformH = 0.20;
        const platformGeo = new THREE.CylinderGeometry(1, 1, platformH, 32, 1, false, Math.PI, Math.PI / 2);
        shelfPlate = new THREE.Mesh(platformGeo, woodTrimMat);
        shelfPlate.scale.set(shelfW, 1, wardD);
        shelfPlate.position.set(cornerDividerX, -wardH / 2 + platformH / 2, wardD / 2);
      } else {
        // Standard thin shelf plate (height = 0.025m)
        shelfPlate = new THREE.Mesh(shelfGeo3D, woodTrimMat);
        shelfPlate.scale.set(shelfW, 1, wardD);
        shelfPlate.position.set(cornerDividerX, yPos, wardD / 2);
      }
      shelfPlate.castShadow = true;
      shelfPlate.receiveShadow = true;
      wardrobeGroup.add(shelfPlate);
    });

    roomGroup.add(wardrobeGroup);


    // SWINGING ROOM DOOR (房门)
    // Placed on left side of south wall: X = -1.65 to -0.65.
    // Frame opening width is 1.00m, from X = -1.65 to -0.65.
    // Door swing hinges around the left edge X = -1.65, Z = 1.55.
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xd4af37, metalness: 0.9, roughness: 0.1 });
    const doorGroup = new THREE.Group();
    doorGroup.name = 'door-hinge';
    // Hinge joint placed at the left frame corner
    doorGroup.position.set(-1.65, 0, roomConfig.width / 2);

    // Door slab mesh
    // width is slightly less than 1.0 to fit frame
    const doorW = 0.97;
    const doorH = roomConfig.door.height - 0.02;
    const doorT = 0.04;
    const doorGeo = new THREE.BoxGeometry(doorW, doorH, doorT);
    const doorMaterial = new THREE.MeshStandardMaterial({ color: 0xaf9a7d, roughness: 0.9 }); // wood door
    const doorSlab = new THREE.Mesh(doorGeo, doorMaterial);
    // Offset door slab so its pivot aligns with the hinge coordinate (left edge)
    doorSlab.position.set(doorW / 2 + 0.015, doorH / 2, 0);
    doorSlab.castShadow = true;
    doorSlab.receiveShadow = true;
    doorGroup.add(doorSlab);

    // Store reference to animate and handle clicks
    doorMeshRef.current = doorGroup;
    roomGroup.add(doorGroup);

    // Door frame (visual borders around door cutout)
    const fMat = new THREE.MeshStandardMaterial({ color: 0xdfdfdf, roughness: 0.8 });
    const fThickness = 0.04;
    const frameGeoL = new THREE.BoxGeometry(fThickness, roomConfig.door.height, wallThickness * 1.5);

    const fLeft = new THREE.Mesh(frameGeoL, fMat);
    fLeft.position.set(-1.65, roomConfig.door.height / 2, roomConfig.width / 2 + wallThickness / 2);
    roomGroup.add(fLeft);

    const fRight = new THREE.Mesh(frameGeoL, fMat);
    fRight.position.set(-0.65, roomConfig.door.height / 2, roomConfig.width / 2 + wallThickness / 2);
    roomGroup.add(fRight);

    const frameGeoT = new THREE.BoxGeometry(1.0 + fThickness * 2, fThickness, wallThickness * 1.5);
    const fTop = new THREE.Mesh(frameGeoT, fMat);
    fTop.position.set(-1.15, roomConfig.door.height + fThickness / 2, roomConfig.width / 2 + wallThickness / 2);
    roomGroup.add(fTop);

    // --- DOOR GROUND OPENING RANGE ARC (门地面弧形开关范围) ---
    const doorRangeGroup = new THREE.Group();
    doorRangeGroup.position.set(-1.65, 0.003, roomConfig.width / 2); // slightly above floor

    const doorArcR = 0.97;
    const arcSegments = 36;

    // 1. Semi-transparent floor sector mesh (90 degree swing area)
    const doorArcShape = new THREE.Shape();
    doorArcShape.moveTo(0, 0);
    for (let i = 0; i <= arcSegments; i++) {
      const angle = (i / arcSegments) * (Math.PI / 2);
      doorArcShape.lineTo(doorArcR * Math.cos(angle), doorArcR * Math.sin(angle));
    }
    doorArcShape.lineTo(0, 0);

    const doorArcSectorGeo = new THREE.ShapeGeometry(doorArcShape);
    doorArcSectorGeo.rotateX(-Math.PI / 2); // Lays flat on floor, extending into -Z (room interior)

    const doorArcSectorMat = new THREE.MeshBasicMaterial({
      color: 0x3b82f6, // crisp architectural blue
      transparent: true,
      opacity: 0.16,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const doorArcSector = new THREE.Mesh(doorArcSectorGeo, doorArcSectorMat);
    doorRangeGroup.add(doorArcSector);

    // 2. Arc outer border line & radial boundaries
    const arcBorderPts: THREE.Vector3[] = [];
    arcBorderPts.push(new THREE.Vector3(0, 0, 0));
    arcBorderPts.push(new THREE.Vector3(doorArcR, 0, 0));

    for (let i = 0; i <= arcSegments; i++) {
      const angle = (i / arcSegments) * (Math.PI / 2);
      arcBorderPts.push(
        new THREE.Vector3(
          doorArcR * Math.cos(angle),
          0,
          -doorArcR * Math.sin(angle)
        )
      );
    }
    arcBorderPts.push(new THREE.Vector3(0, 0, -doorArcR));
    arcBorderPts.push(new THREE.Vector3(0, 0, 0));

    const arcBorderGeo = new THREE.BufferGeometry().setFromPoints(arcBorderPts);
    const arcBorderMat = new THREE.LineBasicMaterial({
      color: 0x1d4ed8,
      transparent: true,
      opacity: 0.75,
    });
    const arcBorderLine = new THREE.Line(arcBorderGeo, arcBorderMat);
    doorRangeGroup.add(arcBorderLine);

    // 3. Radial tick indicators at 30° and 60°
    const ticksPts: THREE.Vector3[] = [];
    [Math.PI / 6, Math.PI / 3].forEach((tickAngle) => {
      const innerR = doorArcR * 0.85;
      const outerR = doorArcR * 1.0;
      ticksPts.push(new THREE.Vector3(innerR * Math.cos(tickAngle), 0, -innerR * Math.sin(tickAngle)));
      ticksPts.push(new THREE.Vector3(outerR * Math.cos(tickAngle), 0, -outerR * Math.sin(tickAngle)));
    });
    const ticksGeo = new THREE.BufferGeometry().setFromPoints(ticksPts);
    const ticksMat = new THREE.LineBasicMaterial({
      color: 0x2563eb,
      transparent: true,
      opacity: 0.6,
    });
    const tickLines = new THREE.LineSegments(ticksGeo, ticksMat);
    doorRangeGroup.add(tickLines);

    roomGroup.add(doorRangeGroup);


    // CEILING CEILING GRID/LAMP (Only visual reference, doesn't block camera)
    // Add grid floor visual if toggled
    if (showGrid) {
      const gridHelper = new THREE.GridHelper(
        Math.max(roomConfig.length, roomConfig.width),
        15,
        0xaaaaaa,
        0xcccccc
      );
      gridHelper.position.y = 0.001; // slightly above floor
      roomGroup.add(gridHelper);
    }

    scene.add(roomGroup);
  };

  // Rebuild/update furniture models when items array changes
  useEffect(() => {
    const itemsGroup = itemsGroupRef.current;
    if (!itemsGroup) return;

    // Reset current meshes
    meshMapRef.current.clear();
    while (itemsGroup.children.length > 0) {
      const mesh = itemsGroup.children[0];
      itemsGroup.remove(mesh);
    }

    // Build meshes for each item
    items.forEach((item) => {
      const mesh = createFurnitureMesh(item);
      itemsGroup.add(mesh);
      meshMapRef.current.set(item.id, mesh);

      // Highlight if selected
      if (item.id === selectedItemId) {
        addSelectionHighlight(mesh);
      }
    });

    // Reset pointlights inside lamps
    pointLightsRef.current = [];
  }, [items, selectedItemId, lightingPreset, floorMaterial, wallColor]);

  // Handle lighting preset updates
  useEffect(() => {
    const dirLight = dirLightRef.current;
    const hemiLight = hemiLightRef.current;
    const scene = sceneRef.current;
    if (!dirLight || !hemiLight || !scene) return;

    // Remove any previous night local lamps if not night
    // (This is already handled when we recreate furniture meshes on lightingPreset change!)

    switch (lightingPreset) {
      case 'morning':
        scene.background = new THREE.Color(0xfbf6ec); // warm cream sky
        hemiLight.color.setHex(0xffecc2);
        hemiLight.groundColor.setHex(0x554433);
        hemiLight.intensity = 0.55;

        dirLight.color.setHex(0xffe5b4); // beautiful morning orange-yellow sun
        dirLight.intensity = 1.1;
        dirLight.position.set(-6, 3, -4); // angled through bay window
        dirLight.castShadow = true;
        break;

      case 'midday':
        scene.background = new THREE.Color(0xf0f2f5); // clean bright sky
        hemiLight.color.setHex(0xffffff);
        hemiLight.groundColor.setHex(0x444444);
        hemiLight.intensity = 0.6;

        dirLight.color.setHex(0xffffff); // pure bright white sun
        dirLight.intensity = 1.3;
        dirLight.position.set(1, 9, -1); // high angle overhead
        dirLight.castShadow = true;
        break;

      case 'evening':
        scene.background = new THREE.Color(0xfae6dc); // warm dusky sky
        hemiLight.color.setHex(0xffd2a6);
        hemiLight.groundColor.setHex(0x3d2b1f);
        hemiLight.intensity = 0.45;

        dirLight.color.setHex(0xff7a33); // strong deep red-orange sunset light
        dirLight.intensity = 1.0;
        dirLight.position.set(-8, 1.8, -4); // very low angled sun rays entering the bay window
        dirLight.castShadow = true;
        break;

      case 'night':
        scene.background = new THREE.Color(0x0e111a); // dark space midnight
        hemiLight.color.setHex(0x223355); // cool deep blue sky
        hemiLight.groundColor.setHex(0x0a0a15);
        hemiLight.intensity = 0.15; // low ambient moonlight

        dirLight.color.setHex(0x556699); // soft blue moonlight
        dirLight.intensity = 0.2;
        dirLight.position.set(4, 6, -3);
        dirLight.castShadow = false; // moonlight shadows can be turned off for performance
        break;
    }
  }, [lightingPreset]);

  // Adjust camera viewMode
  useEffect(() => {
    const camera = cameraRef.current;
    const controls = controlsRef.current;
    const container = containerRef.current;
    if (!camera || !controls || !container) return;

    const width = container.clientWidth;
    const height = container.clientHeight;

    if (viewMode === '2d') {
      // Orthographic TOP blueprint-like camera
      const aspect = width / height;
      const size = 2.4;
      const orthoCam = new THREE.OrthographicCamera(
        -size * aspect,
        size * aspect,
        size,
        -size,
        0.1,
        100
      );
      orthoCam.position.set(0, 8, 0); // pointing straight down
      orthoCam.lookAt(0, 0, 0);

      // Disable rotation controls for 2D mode, only panning and zoom
      controls.enableRotate = false;
      controls.target.set(0, 0, 0);

      cameraRef.current = orthoCam;
    } else if (viewMode === 'ortho') {
      // Orthographic 3D perspective camera (isometric look)
      const aspect = width / height;
      const size = 2.4;
      const orthoCam = new THREE.OrthographicCamera(
        -size * aspect,
        size * aspect,
        size,
        -size,
        0.1,
        100
      );
      orthoCam.position.set(5, 5, 5); // isometric angle
      orthoCam.lookAt(0, 0, 0);

      controls.enableRotate = true;
      controls.target.set(0, 0, 0);

      cameraRef.current = orthoCam;
    } else {
      // Standard 3D perspective
      const persCam = new THREE.PerspectiveCamera(45, width / height, 0.1, 100);
      persCam.position.set(3.5, 4.2, 4.5);
      persCam.lookAt(0, 0.4, 0);

      controls.enableRotate = true;
      controls.target.set(0, 0, 0);

      cameraRef.current = persCam;
    }

    if (controlsRef.current && cameraRef.current) {
      controlsRef.current.object = cameraRef.current;
      controlsRef.current.update();
    }
  }, [viewMode]);

  // Selection visual feedback helper
  const addSelectionHighlight = (mesh: THREE.Group) => {
    // Add visual outline bounding box
    const boxHelper = new THREE.BoxHelper(mesh, new THREE.Color(0x3b82f6)); // bright royal blue
    boxHelper.name = 'selection-outline';
    mesh.add(boxHelper);
  };

  // Helper to calculate project 3D to 2D
  const updateLabels = () => {
    if (!cameraRef.current || !rendererRef.current || !containerRef.current) {
      return;
    }

    const projectPointWithClip = (vec: THREE.Vector3) => {
      const v = vec.clone();
      v.project(cameraRef.current!);
      if (v.z > 1) return null; // Behind camera plane
      const container = containerRef.current!;
      const x = (v.x * .5 + .5) * container.clientWidth;
      const y = (-(v.y * .5) + .5) * container.clientHeight;
      return { x, y };
    };

    // 1. CALCULATE ROOM BOUNDARY SYSTEM RULERS (if showDimensions is true)
    if (showDimensions) {
      const calculateRuler = (
        pStart: THREE.Vector3,
        pEnd: THREE.Vector3,
        pCenter: THREE.Vector3,
        tickValues: { val: number; pos: THREE.Vector3; tipOffset: THREE.Vector3 }[],
        labelStr: string
      ): RoomRuler | null => {
        const startProj = projectPointWithClip(pStart);
        const endProj = projectPointWithClip(pEnd);
        const centerProj = projectPointWithClip(pCenter);

        if (!startProj || !endProj || !centerProj) return null;

        const ticksProj: RulerTick[] = [];
        tickValues.forEach((tick) => {
          const baseP = projectPointWithClip(tick.pos);
          const tipP = projectPointWithClip(tick.pos.clone().add(tick.tipOffset));
          if (baseP && tipP) {
            ticksProj.push({
              base: baseP,
              tip: tipP,
              label: `${tick.val}`,
            });
          }
        });

        return {
          start: startProj,
          end: endProj,
          center: centerProj,
          label: labelStr,
          ticks: ticksProj,
        };
      };

      // Front wall: Length 330 cm (X axis, Z = -1.75, Y = 0)
      const fStart = new THREE.Vector3(-1.65, 0, -1.75);
      const fEnd = new THREE.Vector3(1.65, 0, -1.75);
      const fCenter = new THREE.Vector3(0, 0, -1.75);
      const fTicksData = [
        { val: 0, x: -1.65 },
        { val: 50, x: -1.15 },
        { val: 100, x: -0.65 },
        { val: 150, x: -0.15 },
        { val: 200, x: 0.35 },
        { val: 250, x: 0.85 },
        { val: 300, x: 1.35 },
        { val: 330, x: 1.65 },
      ].map((t) => ({
        val: t.val,
        pos: new THREE.Vector3(t.x, 0, -1.75),
        tipOffset: new THREE.Vector3(0, 0, -0.06),
      }));

      // Left wall: Width 310 cm (Z axis, X = -1.85, Y = 0)
      const lStart = new THREE.Vector3(-1.85, 0, -1.55);
      const lEnd = new THREE.Vector3(-1.85, 0, 1.55);
      const lCenter = new THREE.Vector3(-1.85, 0, 0);
      const lTicksData = [
        { val: 0, z: -1.55 },
        { val: 50, z: -1.05 },
        { val: 100, z: -0.55 },
        { val: 150, z: -0.05 },
        { val: 200, z: 0.45 },
        { val: 250, z: 0.95 },
        { val: 300, z: 1.45 },
        { val: 310, z: 1.55 },
      ].map((t) => ({
        val: t.val,
        pos: new THREE.Vector3(-1.85, 0, t.z),
        tipOffset: new THREE.Vector3(-0.06, 0, 0),
      }));

      // Back wall: Length 330 cm (X axis, Z = 1.75, Y = 0)
      const bStart = new THREE.Vector3(-1.65, 0, 1.75);
      const bEnd = new THREE.Vector3(1.65, 0, 1.75);
      const bCenter = new THREE.Vector3(0, 0, 1.75);
      const bTicksData = [
        { val: 0, x: -1.65 },
        { val: 50, x: -1.15 },
        { val: 100, x: -0.65 },
        { val: 150, x: -0.15 },
        { val: 200, x: 0.35 },
        { val: 250, x: 0.85 },
        { val: 300, x: 1.35 },
        { val: 330, x: 1.65 },
      ].map((t) => ({
        val: t.val,
        pos: new THREE.Vector3(t.x, 0, 1.75),
        tipOffset: new THREE.Vector3(0, 0, 0.06),
      }));

      // Right wall: Width 310 cm (Z axis, X = 1.85, Y = 0)
      const rStart = new THREE.Vector3(1.85, 0, -1.55);
      const rEnd = new THREE.Vector3(1.85, 0, 1.55);
      const rCenter = new THREE.Vector3(1.85, 0, 0);
      const rTicksData = [
        { val: 0, z: -1.55 },
        { val: 50, z: -1.05 },
        { val: 100, z: -0.55 },
        { val: 150, z: -0.05 },
        { val: 200, z: 0.45 },
        { val: 250, z: 0.95 },
        { val: 300, z: 1.45 },
        { val: 310, z: 1.55 },
      ].map((t) => ({
        val: t.val,
        pos: new THREE.Vector3(1.85, 0, t.z),
        tipOffset: new THREE.Vector3(0.06, 0, 0),
      }));

      const frontRuler = calculateRuler(fStart, fEnd, fCenter, fTicksData, "330 cm");
      const leftRuler = calculateRuler(lStart, lEnd, lCenter, lTicksData, "310 cm");
      const backRuler = calculateRuler(bStart, bEnd, bCenter, bTicksData, "330 cm");
      const rightRuler = calculateRuler(rStart, rEnd, rCenter, rTicksData, "310 cm");

      // Height ruler: 280 cm (Y axis, placed at back-left outer corner: X = -1.85, Z = 1.75)
      const hStart = new THREE.Vector3(-1.85, 0, 1.75);
      const hEnd = new THREE.Vector3(-1.85, 2.8, 1.75);
      const hCenter = new THREE.Vector3(-1.85, 1.4, 1.75);
      const hTicksData = [
        { val: 0, y: 0 },
        { val: 50, y: 0.5 },
        { val: 100, y: 1.0 },
        { val: 150, y: 1.5 },
        { val: 200, y: 2.0 },
        { val: 250, y: 2.5 },
        { val: 280, y: 2.8 },
      ].map((t) => ({
        val: t.val,
        pos: new THREE.Vector3(-1.85, t.y, 1.75),
        tipOffset: new THREE.Vector3(-0.06, 0, 0),
      }));
      const heightRuler = calculateRuler(hStart, hEnd, hCenter, hTicksData, "280 cm");

      setRoomRulers({
        front: frontRuler,
        left: leftRuler,
        back: backRuler,
        right: rightRuler,
        height: heightRuler,
      });
    } else {
      setRoomRulers({ front: null, left: null, back: null, right: null, height: null });
    }

    // 2. CALCULATE SELECTED FURNITURE DIMENSIONS (if selectedItemId is set)
    if (!selectedItemId) {
      setLabelPositions({ left: null, right: null, front: null, back: null, selectedCenter: null });
      return;
    }

    const mesh = meshMapRef.current.get(selectedItemId);
    if (!mesh) return;

    // Find the bounding box of the active mesh
    const box = new THREE.Box3().setFromObject(mesh);
    const min = box.min;
    const max = box.max;
    const center = new THREE.Vector3();
    box.getCenter(center);

    // Dimensions of selected item (in cm)
    const itemWidth = Math.round((max.x - min.x) * 100);
    const itemDepth = Math.round((max.z - min.z) * 100);
    const itemHeight = Math.round((max.y - min.y) * 100);

    // Distances to wall planes (in cm)
    // Left Wall is X = -1.65.
    const distLeft = Math.round((min.x - -1.65) * 100);
    // Right Wall is X = 1.65.
    const distRight = Math.round((1.65 - max.x) * 100);
    // Front window wall is Z = -1.55.
    const distFront = Math.round((min.z - -1.55) * 100);
    // Back wardrobe/door wall is Z = 1.55.
    const distBack = Math.round((1.55 - max.z) * 100);

    // Call onUpdateWallDistances callback
    onUpdateWallDistances({
      left: distLeft,
      right: distRight,
      front: distFront,
      back: distBack,
    });

    if (!showDimensions) {
      setLabelPositions({
        left: null,
        right: null,
        front: null,
        back: null,
        selectedCenter: { x: 0, y: 0, w: itemWidth, d: itemDepth, h: itemHeight },
      });
      return;
    }

    // Midpoints of measurement lines
    const ptLeft = new THREE.Vector3(-1.65 + (min.x - -1.65) / 2, center.y, center.z);
    const ptRight = new THREE.Vector3(max.x + (1.65 - max.x) / 2, center.y, center.z);
    const ptFront = new THREE.Vector3(center.x, center.y, -1.55 + (min.z - -1.55) / 2);
    const ptBack = new THREE.Vector3(center.x, center.y, max.z + (1.55 - max.z) / 2);

    const projL = projectPointWithClip(ptLeft);
    const projR = projectPointWithClip(ptRight);
    const projF = projectPointWithClip(ptFront);
    const projB = projectPointWithClip(ptBack);
    const projC = projectPointWithClip(center);

    setLabelPositions({
      left: projL ? { ...projL, val: distLeft } : null,
      right: projR ? { ...projR, val: distRight } : null,
      front: projF ? { ...projF, val: distFront } : null,
      back: projB ? { ...projB, val: distBack } : null,
      selectedCenter: projC ? { ...projC, w: itemWidth, d: itemDepth, h: itemHeight } : null,
    });
  };

  // Mouse handlers for selection & dragging
  const onPointerDown = (event: React.PointerEvent<HTMLCanvasElement>) => {
    if (!canvasRef.current || !cameraRef.current || !sceneRef.current) return;

    // Get normalized mouse coords
    const rect = canvasRef.current.getBoundingClientRect();
    mouseRef.current.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    mouseRef.current.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;

    raycasterRef.current.setFromCamera(mouseRef.current, cameraRef.current);

    // 1. Raycast for swinging door interactive toggle
    const doorHinge = sceneRef.current.getObjectByName('door-hinge');
    if (doorHinge) {
      const doorIntersections = raycasterRef.current.intersectObjects(doorHinge.children, true);
      if (doorIntersections.length > 0) {
        const nextState = !doorOpenRef.current;
        doorOpenRef.current = nextState;
        setDoorOpen(nextState);
        return; // Don't trigger other actions
      }
    }

    // 2. Raycast for furniture dragging and selection
    const furnitureMeshes = Array.from(meshMapRef.current.values());
    const intersects = raycasterRef.current.intersectObjects(furnitureMeshes, true);

    if (intersects.length > 0) {
      // Find the top-level furniture group in parent chain
      let obj: THREE.Object3D | null = intersects[0].object;
      while (obj && !obj.name.startsWith('furniture-')) {
        obj = obj.parent;
      }

      if (obj) {
        const id = obj.userData.id;
        onSelectItem(id);
        dragItemIdRef.current = id;
        isDraggingRef.current = true;

        // Disable OrbitControls during dragging
        if (controlsRef.current) {
          controlsRef.current.enabled = false;
        }

        // Setup drag intersection plane at the item's Y level
        dragPlaneRef.current.setFromNormalAndCoplanarPoint(
          new THREE.Vector3(0, 1, 0),
          obj.position
        );

        // Calculate offset between intersection point and item center
        const intersectPoint = new THREE.Vector3();
        raycasterRef.current.ray.intersectPlane(dragPlaneRef.current, intersectPoint);
        dragOffsetRef.current.copy(obj.position).sub(intersectPoint);
      }
    } else {
      // Clicked on empty space: deselect
      onSelectItem(null);
      onUpdateWallDistances(null);
    }
  };

  const onPointerMove = (event: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDraggingRef.current || !dragItemIdRef.current || !cameraRef.current || !canvasRef.current) return;

    const rect = canvasRef.current.getBoundingClientRect();
    mouseRef.current.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    mouseRef.current.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;

    raycasterRef.current.setFromCamera(mouseRef.current, cameraRef.current);

    const intersectPoint = new THREE.Vector3();
    if (raycasterRef.current.ray.intersectPlane(dragPlaneRef.current, intersectPoint)) {
      const newPos = intersectPoint.add(dragOffsetRef.current);

      // Snapping to grid (5cm grid)
      if (snapToGrid) {
        newPos.x = Math.round(newPos.x / 0.05) * 0.05;
        newPos.z = Math.round(newPos.z / 0.05) * 0.05;
      }

      // Constrain inside room boundaries (accounting for furniture sizes and rotation)
      // Room size: X in [-1.65, 1.65], Z in [-1.55, 1.55]
      // Let's retrieve active item's bounds
      const item = items.find((i) => i.id === dragItemIdRef.current);
      if (item) {
        // Calculate the world-space half-width (halfW) and half-depth (halfD)
        // by projecting the rotated local box bounds onto the world X and Z axes.
        const theta = item.rotation || 0;
        const w = item.width;
        const d = item.depth;
        const halfW = (Math.abs(w * Math.cos(theta)) + Math.abs(d * Math.sin(theta))) / 2;
        const halfD = (Math.abs(w * Math.sin(theta)) + Math.abs(d * Math.cos(theta))) / 2;

        // Clip center coordinates inside walls exactly (no extra gap safety so they can touch the wall)
        const minX = -1.65 + halfW;
        const maxX = 1.65 - halfW;
        const minZ = -1.55 + halfD;
        const maxZ = 1.55 - halfD;

        newPos.x = Math.max(minX, Math.min(maxX, newPos.x));
        newPos.z = Math.max(minZ, Math.min(maxZ, newPos.z));

        // Wardrobe buffer collision: Wardrobe covers Z from 0.95 to 1.55, and X from -0.85 to 1.45
        // If furniture centers cross this area, let's keep them out of wardrobe bounds
        if (newPos.x - halfW < 1.45 && newPos.x + halfW > -0.85 && newPos.z + halfD > 0.95) {
          // If collision occurs, slide the furniture along the border
          const pushXLeft = -0.85 - halfW;
          const pushXRight = 1.45 + halfW;
          const pushZ = 0.95 - halfD;

          const diffXLeft = Math.abs(newPos.x - pushXLeft);
          const diffXRight = Math.abs(newPos.x - pushXRight);
          const diffZ = Math.abs(newPos.z - pushZ);

          const minDiff = Math.min(diffXLeft, diffXRight, diffZ);
          if (minDiff === diffZ) {
            newPos.z = pushZ;
          } else if (minDiff === diffXLeft) {
            newPos.x = pushXLeft;
          } else {
            newPos.x = pushXRight;
          }
        }

        // Call callback to update state
        onUpdateItemPosition(dragItemIdRef.current, newPos.x, newPos.z);
      }
    }
  };

  const onPointerUp = () => {
    isDraggingRef.current = false;
    dragItemIdRef.current = null;

    // Re-enable OrbitControls
    if (controlsRef.current) {
      controlsRef.current.enabled = true;
    }
  };

  return (
    <div id="canvas-view-container" ref={containerRef} className="relative w-full h-full bg-gray-100 select-none overflow-hidden rounded-xl">
      <canvas
        id="bedroom-threejs-canvas"
        ref={canvasRef}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        className="block w-full h-full cursor-grab active:cursor-grabbing outline-none"
      />

      {/* ROOM SYSTEM RULERS (scale with ticks, unit cm) */}
      {showDimensions && (
        <svg className="absolute inset-0 pointer-events-none w-full h-full">
          {(['front', 'left', 'back', 'right', 'height'] as const).map((key) => {
            const ruler = roomRulers[key];
            if (!ruler) return null;
            return (
              <g key={key} id={`room-ruler-${key}`} className="opacity-95">
                {/* Main dimension line */}
                <line
                  x1={ruler.start.x}
                  y1={ruler.start.y}
                  x2={ruler.end.x}
                  y2={ruler.end.y}
                  stroke="#4f46e5"
                  strokeWidth="2"
                />
                
                {/* Tick marks and tick text labels */}
                {ruler.ticks.map((tick, idx) => (
                  <g key={idx}>
                    <line
                      x1={tick.base.x}
                      y1={tick.base.y}
                      x2={tick.tip.x}
                      y2={tick.tip.y}
                      stroke="#4f46e5"
                      strokeWidth="1.5"
                    />
                    {/* Tick numeric label */}
                    <text
                      x={tick.tip.x}
                      y={tick.tip.y}
                      dx={key === 'left' || key === 'height' ? -10 : key === 'right' ? 10 : 0}
                      dy={key === 'front' ? -8 : key === 'back' ? 12 : 3}
                      fill="#4338ca"
                      fontSize="9"
                      fontFamily="monospace"
                      textAnchor="middle"
                      className="select-none font-bold"
                    >
                      {tick.label}
                    </text>
                  </g>
                ))}

                {/* Overall Dimension Text Badge in Center */}
                <g transform={`translate(${ruler.center.x}, ${ruler.center.y})`}>
                  <rect
                    x="-32"
                    y="-10"
                    width="64"
                    height="20"
                    rx="6"
                    fill="#312e81"
                    stroke="#4338ca"
                    strokeWidth="1.2"
                  />
                  <text
                    y="4"
                    fill="#e0e7ff"
                    fontSize="10"
                    fontWeight="bold"
                    fontFamily="sans-serif"
                    textAnchor="middle"
                  >
                    {ruler.label}
                  </text>
                </g>
              </g>
            );
          })}
        </svg>
      )}

      {/* RENDER DYNAMIC DIMENSION LABELS/LINES IN SCREEN SPACE */}
      {selectedItemId && showDimensions && (
        <svg className="absolute inset-0 pointer-events-none w-full h-full">
          {/* We draw the dotted line segments in svg on top of canvas for high precision and beauty */}
          {labelPositions.left && labelPositions.selectedCenter && (
            <g id="line-left">
              <line
                x1={labelPositions.left.x}
                y1={labelPositions.left.y}
                x2={labelPositions.selectedCenter.x}
                y2={labelPositions.selectedCenter.y}
                stroke="#3b82f6"
                strokeWidth="1.5"
                strokeDasharray="4"
              />
            </g>
          )}
          {labelPositions.right && labelPositions.selectedCenter && (
            <g id="line-right">
              <line
                x1={labelPositions.selectedCenter.x}
                y1={labelPositions.selectedCenter.y}
                x2={labelPositions.right.x}
                y2={labelPositions.right.y}
                stroke="#3b82f6"
                strokeWidth="1.5"
                strokeDasharray="4"
              />
            </g>
          )}
          {labelPositions.front && labelPositions.selectedCenter && (
            <g id="line-front">
              <line
                x1={labelPositions.front.x}
                y1={labelPositions.front.y}
                x2={labelPositions.selectedCenter.x}
                y2={labelPositions.selectedCenter.y}
                stroke="#22c55e"
                strokeWidth="1.5"
                strokeDasharray="4"
              />
            </g>
          )}
          {labelPositions.back && labelPositions.selectedCenter && (
            <g id="line-back">
              <line
                x1={labelPositions.selectedCenter.x}
                y1={labelPositions.selectedCenter.y}
                x2={labelPositions.back.x}
                y2={labelPositions.back.y}
                stroke="#22c55e"
                strokeWidth="1.5"
                strokeDasharray="4"
              />
            </g>
          )}
        </svg>
      )}

      {/* TEXT LABELS */}
      {selectedItemId && labelPositions.selectedCenter && (
        <div className="absolute inset-0 pointer-events-none">
          {/* Wall Distances Labels */}
          {showDimensions && labelPositions.left && labelPositions.left.val > 0 && (
            <div
              id="badge-left"
              style={{ left: `${labelPositions.left.x}px`, top: `${labelPositions.left.y}px` }}
              className="absolute transform -translate-x-1/2 -translate-y-1/2 bg-blue-600 text-white font-mono text-[10px] px-1.5 py-0.5 rounded shadow border border-blue-400"
            >
              {labelPositions.left.val} cm
            </div>
          )}
          {showDimensions && labelPositions.right && labelPositions.right.val > 0 && (
            <div
              id="badge-right"
              style={{ left: `${labelPositions.right.x}px`, top: `${labelPositions.right.y}px` }}
              className="absolute transform -translate-x-1/2 -translate-y-1/2 bg-blue-600 text-white font-mono text-[10px] px-1.5 py-0.5 rounded shadow border border-blue-400"
            >
              {labelPositions.right.val} cm
            </div>
          )}
          {showDimensions && labelPositions.front && labelPositions.front.val > 0 && (
            <div
              id="badge-front"
              style={{ left: `${labelPositions.front.x}px`, top: `${labelPositions.front.y}px` }}
              className="absolute transform -translate-x-1/2 -translate-y-1/2 bg-green-600 text-white font-mono text-[10px] px-1.5 py-0.5 rounded shadow border border-green-400"
            >
              {labelPositions.front.val} cm
            </div>
          )}
          {showDimensions && labelPositions.back && labelPositions.back.val > 0 && (
            <div
              id="badge-back"
              style={{ left: `${labelPositions.back.x}px`, top: `${labelPositions.back.y}px` }}
              className="absolute transform -translate-x-1/2 -translate-y-1/2 bg-green-600 text-white font-mono text-[10px] px-1.5 py-0.5 rounded shadow border border-green-400"
            >
              {labelPositions.back.val} cm
            </div>
          )}

          {/* Current selected item sizes badge */}
          <div
            id="badge-center"
            style={{
              left: `${labelPositions.selectedCenter.x}px`,
              top: `${labelPositions.selectedCenter.y - 45}px`,
            }}
            className="absolute transform -translate-x-1/2 -translate-y-1/2 bg-gray-900/90 text-white font-sans text-xs px-2 py-1 rounded shadow-lg border border-gray-700 flex flex-col items-center gap-0.5"
          >
            <span className="font-semibold text-[10px] text-gray-400">尺寸 (Size)</span>
            <span className="font-mono text-[11px]">
              {labelPositions.selectedCenter.w} × {labelPositions.selectedCenter.d} × {labelPositions.selectedCenter.h} cm
            </span>
          </div>
        </div>
      )}

      {/* 3D COMPASS AND ORIENTATION HUD */}
      <div className="absolute top-4 right-4 bg-black/75 backdrop-blur-md rounded-2xl p-3 border border-white/10 flex items-center gap-3 shadow-2xl pointer-events-none select-none animate-fade-in z-30">
        {/* Animated 3D Compass dial */}
        <div className="relative w-12 h-12 rounded-full border border-white/20 bg-[#121214] flex items-center justify-center shrink-0">
          {/* Compass Rose markings */}
          <span className="absolute text-[8px] font-bold text-indigo-400 -translate-y-4" style={{ transform: 'rotate(-30deg)', transformOrigin: 'center 16px' }}>N</span>
          <span className="absolute text-[8px] font-bold text-gray-500 translate-x-4" style={{ transform: 'rotate(-30deg)', transformOrigin: '-16px center' }}>E</span>
          <span className="absolute text-[8px] font-bold text-gray-500 translate-y-4" style={{ transform: 'rotate(-30deg)', transformOrigin: 'center -16px' }}>S</span>
          <span className="absolute text-[8px] font-bold text-gray-500 -translate-x-4" style={{ transform: 'rotate(-30deg)', transformOrigin: '16px center' }}>W</span>
          
          {/* Northeast Highlight pointing straight up */}
          <span className="absolute text-[9px] font-black text-emerald-400 -translate-y-5.5">NE</span>
          
          {/* Elegant Compass Dial Needle */}
          <div className="absolute w-1 h-8 flex flex-col justify-between items-center transition-transform duration-300" style={{ transform: 'rotate(-30deg)' }}>
            {/* North Red Needle */}
            <div className="w-0 h-0 border-l-[3px] border-l-transparent border-r-[3px] border-r-transparent border-b-[14px] border-b-red-500" />
            {/* South Silver Needle */}
            <div className="w-0 h-0 border-l-[3px] border-l-transparent border-r-[3px] border-r-transparent border-t-[14px] border-t-gray-400" />
          </div>
          
          {/* Center pivot point */}
          <div className="absolute w-1.5 h-1.5 bg-white rounded-full border border-black/35 shadow" />
        </div>

        {/* Text info */}
        <div className="flex flex-col font-sans">
          <span className="text-[10px] text-gray-400 font-bold uppercase tracking-wider">房屋/飘窗方位</span>
          <span className="text-xs text-white font-semibold flex items-center gap-1 mt-0.5">
            <span className="px-1 py-0.5 rounded bg-emerald-950/50 border border-emerald-500/30 text-emerald-400 text-[9px] font-bold font-mono">东北偏北</span>
            <span>飘窗朝向东北偏北 (NEbN)</span>
          </span>
        </div>
      </div>

      {/* HINT OVERLAYS */}
      <div className="absolute bottom-3 left-3 bg-black/60 backdrop-blur-md text-white text-[10px] px-3 py-1.5 rounded-lg flex items-center gap-3 border border-white/10 pointer-events-none font-sans">
        <div className="flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-blue-500 animate-pulse" />
          <span>点击门可以开关门 (Click door to swing)</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-green-500" />
          <span>拖拽家具摆放 (Drag to move items)</span>
        </div>
      </div>
    </div>
  );
}
