import * as THREE from "three";
import { COLORES } from "../../config/maqueta";

/** Materiales compartidos de los objetos impresos en 3D. */
export const MAT = {
  terracota: new THREE.MeshPhysicalMaterial({ color: COLORES.pla, roughness: 0.42, metalness: 0, clearcoat: 0.25, clearcoatRoughness: 0.5, sheen: 0.3, sheenColor: new THREE.Color("#ffb38a") }),
  terracotaClara: new THREE.MeshPhysicalMaterial({ color: "#d4844a", roughness: 0.5, clearcoat: 0.2, clearcoatRoughness: 0.5 }),
  blanco: new THREE.MeshStandardMaterial({ color: COLORES.plaBlanco, roughness: 0.6 }),
  negro: new THREE.MeshStandardMaterial({ color: "#0b0b0d", roughness: 0.5 }),
  hueco: new THREE.MeshBasicMaterial({ color: "#050505" }),
  pcbAzul: new THREE.MeshStandardMaterial({ color: "#1f4fa8", roughness: 0.45, metalness: 0.1 }),
  metal: new THREE.MeshStandardMaterial({ color: "#c9c9c9", roughness: 0.3, metalness: 0.9 }),
  servo: new THREE.MeshStandardMaterial({ color: "#2a59c9", roughness: 0.5 }),
};
