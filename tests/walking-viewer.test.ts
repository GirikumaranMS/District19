import { describe, it, expect } from "vitest";
import * as THREE from "three";
import {
  classifyShirtMeshes,
  isPngFile,
  pickWalkClip,
} from "@/lib/three/walking-shirt-helpers";

describe("walking-shirt-helpers", () => {
  it("picks embedded walk clip first and falls back safely when no clips exist", () => {
    expect(pickWalkClip([])).toEqual({
      clip: null,
      clipName: null,
      clipNames: [],
      hasClips: false,
    });

    const idle = new THREE.AnimationClip("Idle", 1, []);
    const walk = new THREE.AnimationClip("Avatar_Walk_Loop", 1.2, []);
    const picked = pickWalkClip([idle, walk]);
    expect(picked.hasClips).toBe(true);
    expect(picked.clipName).toBe("Avatar_Walk_Loop");
    expect(picked.clip).toBe(walk);

    const noWalkPicked = pickWalkClip([idle]);
    expect(noWalkPicked.hasClips).toBe(true);
    expect(noWalkPicked.clipName).toBe("Idle");
  });

  it("classifies graphic/decal meshes separately from shirt fabric meshes", () => {
    const group = new THREE.Group();

    const body = new THREE.Mesh(
      new THREE.BoxGeometry(),
      new THREE.MeshStandardMaterial({ name: "Avatar_Skin" })
    );
    body.name = "Body_Skin";

    const shirt = new THREE.Mesh(
      new THREE.BoxGeometry(),
      new THREE.MeshStandardMaterial({ name: "Cotton_Fabric" })
    );
    shirt.name = "Oversized_TShirt";

    const printMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(),
      new THREE.MeshStandardMaterial({ name: "Front_Graphic_Decal" })
    );
    printMesh.name = "Chest_Graphic";

    group.add(body, shirt, printMesh);

    const classified = classifyShirtMeshes(group);
    expect(classified.shirtMeshes).toEqual([shirt]);
    expect(classified.graphicMeshes).toEqual([printMesh]);
    expect(classified.allMeshNames).toEqual(["Body_Skin", "Oversized_TShirt", "Chest_Graphic"]);

    const overridden = classifyShirtMeshes(group, "Body_Skin");
    expect(overridden.shirtMeshes).toEqual([body]);
    expect(overridden.graphicMeshes).toEqual([]);
  });

  it("validates transparent PNG files by mime type or .png extension", () => {
    expect(isPngFile({ type: "image/png", name: "art.webp" })).toBe(true);
    expect(isPngFile({ type: "", name: "front-print.PNG" })).toBe(true);
    expect(isPngFile({ type: "image/jpeg", name: "photo.jpg" })).toBe(false);
  });
});
