import * as THREE from "three";
import { clamp01, easeInOutCubic, lerp } from "@shared/utils/math";
import { COVER_H, COVER_W, PAGE_H, PAGE_W } from "./book-3d-constants";

export function getIdleCameraZ(camera: THREE.PerspectiveCamera): number {
  const vFov = THREE.MathUtils.degToRad(camera.fov);
  const halfTanV = Math.tan(vFov / 2);
  const halfTanH = halfTanV * camera.aspect;

  // Frame the closed book larger while leaving room below for the CTA cue
  const zForHeight = (COVER_H * 0.52) / (halfTanV * 0.68);
  const zForWidth = (COVER_W * 0.56) / (halfTanH * 0.84);
  return Math.max(zForHeight, zForWidth, 4.6);
}

export function getReadingCameraPose(
  camera: THREE.PerspectiveCamera,
  viewH: number,
  progress: number
): { x: number; y: number; z: number } {
  const vFov = THREE.MathUtils.degToRad(camera.fov);
  const halfTanV = Math.tan(vFov / 2);
  const halfTanH = halfTanV * camera.aspect;

  // Smooth continuous framing interpolation without a hard 700px breakpoint jump
  const hT = clamp01((viewH - 600) / 160);
  const widthFill = lerp(0.91, 0.94, hT);
  const heightFill = lerp(0.64, 0.67, hT);

  const zForWidth = (PAGE_W * 0.52) / (halfTanH * widthFill);
  const zForHeight = (PAGE_H * 0.54) / (halfTanV * heightFill);
  const baseZ = Math.max(zForWidth, zForHeight, 4.9);

  // Subtle pullback during page flips and panning to prevent perceived scale jumps
  const panP = easeInOutCubic(clamp01((progress - 0.67) / 0.33));
  const flip1Arc = Math.sin(clamp01((progress - 0.04) / 0.26) * Math.PI);
  const flip2Arc = Math.sin(clamp01((progress - 0.37) / 0.26) * Math.PI);
  const panArc = Math.sin(panP * Math.PI);
  const midPullback = Math.max(flip1Arc, flip2Arc) * 0.1 + panArc * 0.08;

  const centerX = lerp(-PAGE_W * 0.5, PAGE_W * 0.5, panP);
  const centerY = lerp(0.04, 0.02, hT);
  return { x: centerX, y: centerY, z: baseZ + midPullback };
}

export function getBabiesPageCameraPose(
  camera: THREE.PerspectiveCamera,
  viewH: number
): { x: number; y: number; z: number } {
  const vFov = THREE.MathUtils.degToRad(camera.fov);
  const halfTanV = Math.tan(vFov / 2);
  const halfTanH = halfTanV * camera.aspect;

  const hT = clamp01((viewH - 600) / 160);
  const widthFill = lerp(0.93, 0.96, hT);
  const heightFill = lerp(0.66, 0.7, hT);

  const zForWidth = (PAGE_W * 0.51) / (halfTanH * widthFill);
  const zForHeight = (PAGE_H * 0.54) / (halfTanV * heightFill);
  const baseZ = Math.max(zForWidth, zForHeight, 4.7);

  return { x: PAGE_W * 0.45, y: lerp(-0.1, -0.06, hT), z: baseZ };
}

export function getDoubleSpreadCameraPose(
  camera: THREE.PerspectiveCamera,
  viewH: number
): { x: number; y: number; z: number } {
  const vFov = THREE.MathUtils.degToRad(camera.fov);
  const halfTanV = Math.tan(vFov / 2);
  const halfTanH = halfTanV * camera.aspect;

  const hT = clamp01((viewH - 600) / 160);
  const heightFill = lerp(0.8, 0.84, hT);

  // Frame both open pages nearly edge-to-edge with subtle 3D low-angle perspective
  const zForWidth = (PAGE_W * 0.995) / (halfTanH * 0.99);
  const zForHeight = (PAGE_H * 0.52) / (halfTanV * heightFill);
  const z = Math.max(zForWidth, zForHeight, 4.6);

  return { x: 0, y: lerp(-0.14, -0.1, hT), z };
}
