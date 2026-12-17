"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";

export function ThreeSpecimen({ speciesLabel }: { speciesLabel: string }) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [dragging, setDragging] = useState(false);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const isPhone = window.matchMedia("(max-width: 767px)").matches;
    const disableLoop = prefersReduced || isPhone;
    const width = container.clientWidth || 380;
    const height = container.clientHeight || 260;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100);
    camera.position.set(0, 0.4, 4.4);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    container.innerHTML = "";
    container.appendChild(renderer.domElement);

    // Hydrodynamic geometric specimen hull (abstract wireframe + iridescent inner core)
    const group = new THREE.Group();

    const hullGeo = new THREE.SphereGeometry(1.15, 28, 18);
    hullGeo.scale(1.65, 0.62, 0.42);
    const wireMat = new THREE.MeshBasicMaterial({
      color: 0x29d9f2,
      wireframe: true,
      transparent: true,
      opacity: 0.38,
    });
    const hullWire = new THREE.Mesh(hullGeo, wireMat);
    group.add(hullWire);

    const coreGeo = new THREE.OctahedronGeometry(0.7, 2);
    coreGeo.scale(1.5, 0.52, 0.35);
    const coreMat = new THREE.MeshStandardMaterial({
      color: 0x00c9b7,
      metalness: 0.65,
      roughness: 0.2,
      transparent: true,
      opacity: 0.55,
    });
    const coreMesh = new THREE.Mesh(coreGeo, coreMat);
    group.add(coreMesh);

    // Subtle caudal geometric fin ring
    const finGeo = new THREE.ConeGeometry(0.55, 0.9, 4);
    finGeo.rotateZ(Math.PI / 2);
    const finMesh = new THREE.Mesh(finGeo, wireMat);
    finMesh.position.set(-1.95, 0, 0);
    finMesh.scale.set(0.7, 1, 0.25);
    group.add(finMesh);

    // Orbital scan ring
    const ringGeo = new THREE.TorusGeometry(2.1, 0.012, 12, 80);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0x00c9b7,
      transparent: true,
      opacity: 0.32,
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = Math.PI / 2.4;
    group.add(ring);

    scene.add(group);

    const light1 = new THREE.DirectionalLight(0x29d9f2, 2.2);
    light1.position.set(3, 4, 5);
    scene.add(light1);

    const light2 = new THREE.AmbientLight(0x0a2238, 1.5);
    scene.add(light2);

    let isPointerDown = false;
    let lastX = 0;
    let lastY = 0;

    const onPointerDown = (e: PointerEvent) => {
      isPointerDown = true;
      setDragging(true);
      lastX = e.clientX;
      lastY = e.clientY;
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!isPointerDown) return;
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      group.rotation.y += dx * 0.01;
      group.rotation.x = Math.max(-0.6, Math.min(0.6, group.rotation.x + dy * 0.008));
      lastX = e.clientX;
      lastY = e.clientY;
      if (disableLoop) renderer.render(scene, camera);
    };
    const onPointerUp = () => {
      isPointerDown = false;
      setDragging(false);
    };

    const el = renderer.domElement;
    el.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);

    let rafId = 0;
    const renderLoop = () => {
      if (!disableLoop && !isPointerDown) {
        group.rotation.y += 0.0045;
      }
      renderer.render(scene, camera);
      if (!disableLoop) {
        rafId = requestAnimationFrame(renderLoop);
      }
    };

    renderLoop();

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || 380;
      const h = container.clientHeight || 260;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener("resize", onResize);

    return () => {
      cancelAnimationFrame(rafId);
      el.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("resize", onResize);
      hullGeo.dispose();
      coreGeo.dispose();
      finGeo.dispose();
      ringGeo.dispose();
      wireMat.dispose();
      coreMat.dispose();
      ringMat.dispose();
      renderer.dispose();
    };
  }, [speciesLabel]);

  return (
    <div className="relative h-64 w-full overflow-hidden rounded-2xl bg-[#04101E] ring-1 ring-[#29D9F2]/20">
      <div
        ref={mountRef}
        className={`h-full w-full ${dragging ? "cursor-grabbing" : "cursor-grab"}`}
        aria-label={`Interactive 3D anatomical geometry preview for ${speciesLabel}`}
      />
      <div className="pointer-events-none absolute top-3 left-3 flex items-center gap-2 rounded-full bg-[#061526]/80 px-3 py-1 text-[10px] font-medium uppercase tracking-[0.18em] text-[#29D9F2] ring-1 ring-white/10">
        3D Specimen Preview • Drag to Rotate
      </div>
      <div className="pointer-events-none absolute bottom-3 right-3 text-[10px] font-mono text-[#AAB8C5]">
        {speciesLabel} • Interactive Mesh
      </div>
    </div>
  );
}
