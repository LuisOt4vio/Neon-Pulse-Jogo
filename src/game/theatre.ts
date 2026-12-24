import * as T from "three";
import { cabin, type Ride } from "./cabinSet";
import { Kit } from "./cast";
import { sets, type Frame, type Stage } from "./recallSets";

/**
 * Palco do elevador: uma cena própria, separada do labirinto, que encena a
 * memória do andar e depois a descida. Sempre as mesmas quatro luzes, para os
 * materiais compilarem uma vez só.
 */
export class Theatre {
  readonly scene = new T.Scene();
  readonly camera = new T.PerspectiveCamera(62, 1, 0.03, 40);
  private ambient = new T.HemisphereLight(0xbfd6de, 0x1a1512, 0.3);
  private key = new T.SpotLight(0xffffff, 0, 24, 0.72, 0.75, 1.7);
  private fill = new T.PointLight(0xffffff, 0, 9, 1.8);
  private rim = new T.PointLight(0xffffff, 0, 13, 1.8);
  private kit?: Kit;
  private film?: ReturnType<(typeof sets)[number]>;
  private ride?: ReturnType<typeof cabin>;

  constructor(shadows: boolean) {
    this.scene.background = new T.Color(0x020405);
    this.scene.fog = new T.FogExp2(0x04080a, 0.075);
    this.key.castShadow = shadows;
    this.key.shadow.mapSize.set(1024, 1024);
    this.key.shadow.camera.near = 0.12;
    this.key.shadow.bias = -0.0015;
    this.key.shadow.normalBias = 0.02;
    this.scene.add(
      this.camera,
      this.ambient,
      this.key,
      this.key.target,
      this.fill,
      this.rim,
    );
  }
  private stage(): Stage {
    this.clear();
    const root = new T.Group();
    this.scene.add(root);
    this.kit = new Kit(root);
    this.camera.rotation.order = "YXZ";
    (this.scene.fog as T.FogExp2).color.setHex(0x04080a);
    const { scene, camera, ambient, key, fill, rim } = this;
    return { kit: this.kit, scene, camera, ambient, key, fill, rim };
  }
  playMemory(floor: number) {
    this.film = sets[floor](this.stage());
    this.ride = undefined;
  }
  playRide() {
    this.ride = cabin(this.stage());
    this.film = undefined;
  }
  memory(t: number, calm: boolean): Frame {
    return this.film!(t, calm);
  }
  descend(t: number, ride: Ride, calm: boolean): Frame {
    return this.ride!(t, ride, calm);
  }
  shadows(on: boolean) {
    this.key.castShadow = on;
  }
  size(aspect: number) {
    if (Math.abs(this.camera.aspect - aspect) < 1e-4) return;
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
  }
  private clear() {
    // As mãos ficam presas à câmera; saem junto com a cena.
    this.camera.traverse((o) => {
      if (o instanceof T.Mesh) o.geometry.dispose();
    });
    this.camera.clear();
    this.kit?.dispose();
    this.kit?.root.removeFromParent();
    this.kit = undefined;
  }
  dispose() {
    this.clear();
    this.key.shadow.dispose();
  }
}
