import { CanvasTexture, DoubleSide, MeshBasicMaterial, Object3D, Raycaster } from 'three';
import { damp } from './figure';
import { CH, CW, channels } from './channels';
import { canvasTexture, find, meshOf, type Corner, type Kit, type Press } from './parts';
import { hiss, knock } from './audio';

const W = 208;
const H = 156;

type Paint = (g: CanvasRenderingContext2D, t: number) => void;

const disc = (g: CanvasRenderingContext2D, x: number, y: number, r: number) => {
  g.beginPath();
  g.arc(x, y, r, 0, 7);
  g.fill();
};
const fill = (g: CanvasRenderingContext2D, ...stops: string[]) => {
  const s = g.createLinearGradient(0, 0, 0, H);
  stops.forEach((c, i) => s.addColorStop(i / (stops.length - 1), c));
  g.fillStyle = s;
  g.fillRect(0, 0, W, H);
};

/*
 * What the television shows for each box. A mood and a title, drawn from plain shapes:
 * no characters, logos or frames from any of the series.
 */
const shows: { name: string; who?: string; paint: Paint }[] = [
  {
    name: 'BLACK LAGOON',
    who: 'Revy',
    paint: (g, t) => {
      fill(g, '#2a0d22', '#c2452d', '#f0a04b');
      g.fillStyle = '#ffd890';
      disc(g, 140, 74, 21);
      for (let k = 0; k < 4; k++) {
        g.fillStyle = ['#7a2a30', '#51202c', '#2d1622', '#140c14'][k];
        g.beginPath();
        g.moveTo(0, H);
        for (let x = 0; x <= W; x += 6) g.lineTo(x, 84 + k * 14 + Math.sin(x * 0.045 + t * (1.4 - k * 0.2) + k * 2) * 4);
        g.lineTo(W, H);
        g.fill();
      }
    },
  },
  {
    name: 'OWARI NO SERAPH',
    paint: (g, t) => {
      fill(g, '#04130f', '#0c3b30', '#071712');
      g.fillStyle = '#c9f5dd';
      disc(g, 150, 48, 22);
      g.fillStyle = '#0a2c24';
      disc(g, 159, 43, 20);
      g.fillStyle = 'rgba(180,245,215,.75)';
      for (let i = 0; i < 16; i++) {
        const y = ((i * 37 + t * 16) % (H + 20)) - 10;
        g.save();
        g.translate((i * 53) % W + Math.sin(t + i) * 9, y);
        g.rotate(Math.sin(t * 1.4 + i) * 1.1);
        g.fillRect(-5, -1, 10, 2);
        g.restore();
      }
    },
  },
  {
    name: 'THE QUINTESSENTIAL QUINTUPLETS',
    who: 'Nino',
    paint: (g, t) => {
      fill(g, '#fbd7e4', '#f3a6c0');
      ['#e4607e', '#8a63c9', '#4b9ad8', '#efb03b', '#5cb27a'].forEach((c, i) => {
        const a = (i / 5) * Math.PI * 2 + t * 0.5;
        g.fillStyle = c;
        disc(g, W / 2 + Math.cos(a) * 34, 62 + Math.sin(a) * 34, 15 + (i === 1 ? 5 + Math.sin(t * 4) * 2 : 0));
      });
    },
  },
  {
    name: 'TORADORA!',
    who: 'Ami Kawashima',
    paint: (g, t) => {
      fill(g, '#f7a23c', '#e9742b');
      g.fillStyle = '#3a1a10';
      for (let i = -1; i < 9; i++) {
        const y = i * 20 + ((t * 12) % 20);
        for (const s of [0, 1]) {
          g.beginPath();
          g.moveTo(s ? W : 0, y);
          g.quadraticCurveTo(s ? W - 40 : 40, y + 2, s ? W - 74 : 74, y + 13);
          g.quadraticCurveTo(s ? W - 38 : 38, y + 10, s ? W : 0, y + 11);
          g.fill();
        }
      }
    },
  },
  {
    name: 'DARLING IN THE FRANXX',
    who: 'Zero Two',
    paint: (g, t) => {
      fill(g, '#160a1c', '#4b1330');
      const a = t * 0.9;
      g.globalCompositeOperation = 'lighter';
      for (let k = 0; k < 14; k++) {
        const b = a - k * 0.09;
        g.globalAlpha = 0.5 * (1 - k / 14);
        g.fillStyle = '#ff4d6d';
        disc(g, W / 2 + Math.cos(b) * 46, 64 + Math.sin(b * 2) * 22, 12 - k * 0.5);
        g.fillStyle = '#4d9bff';
        disc(g, W / 2 - Math.cos(b) * 46, 64 - Math.sin(b * 2) * 22, 12 - k * 0.5);
      }
      g.globalAlpha = 1;
      g.globalCompositeOperation = 'source-over';
    },
  },
  {
    name: 'AKAME GA KILL!',
    who: 'Akame',
    paint: (g, t) => {
      fill(g, '#070507', '#1c0609');
      g.fillStyle = '#c3131f';
      disc(g, W / 2, 62, 36);
      const k = (t % 2.4) / 0.35;
      if (k < 3) {
        g.strokeStyle = `rgba(255,255,255,${Math.max(0, 1 - Math.max(0, k - 1) / 2)})`;
        g.lineWidth = 2.5;
        g.beginPath();
        g.moveTo(34, 112);
        g.lineTo(34 + 140 * Math.min(1, k), 112 - 100 * Math.min(1, k));
        g.stroke();
      }
    },
  },
];

export class Shelf implements Corner {
  private boxes: { node: Object3D; home: number; out: number }[];
  private g: CanvasRenderingContext2D;
  private texture: CanvasTexture;
  private pick = -1;
  private channel = 0;
  private glass;
  private since = 0;
  private frame = 0;

  constructor(private kit: Kit) {
    this.boxes = shows.map((_, i) => {
      const node = find(kit.scene, `Box${i + 1}`);
      return { node, home: node.position.z, out: 0 };
    });
    const { g, texture } = canvasTexture(CW, CH);
    this.g = g;
    this.texture = texture;
    // The packed mesh has its v axis running down the glass.
    texture.flipY = false;
    const screen = (this.glass = meshOf(find(kit.scene, 'TvScreen')));
    const glass = new MeshBasicMaterial({ map: texture, side: DoubleSide });
    glass.color.setScalar(1.35);
    screen.material = glass;
  }

  enter() {
    this.tell();
  }

  private tell() {
    const show = shows[this.pick];
    if (!show) this.kit.say(`Channel ${this.channel + 1}: ${channels[this.channel].name}.`);
    else this.kit.say(show.who ? `For ${show.who}.` : 'On the shelf.');
  }

  act(id: string) {
    if (id === 'next') {
      // From a box back to the channel that was on; otherwise the next one.
      if (this.pick < 0) this.channel = (this.channel + 1) % channels.length;
      this.pick = -1;
      this.since = 0;
      knock(420, 0.05, 0.5);
      hiss(3000, 0.18, 0.4);
      this.tell();
      return;
    }
    const i = Number(id);
    this.pick = this.pick === i ? -1 : i;
    this.since = 0;
    knock(260, 0.08, 0.5);
    hiss(3000, 0.18, 0.4);
    this.tell();
  }

  press(kind: Press, ray: Raycaster) {
    if (kind !== 'down') return;
    const i = this.boxes.findIndex((b) => ray.intersectObject(b.node, true).length > 0);
    if (i >= 0) this.act(String(i));
    else if (ray.intersectObject(this.glass, true).length) this.act('next');
  }

  update(dt: number, time: number, active: boolean) {
    this.since += dt;
    this.boxes.forEach((b, i) => {
      b.out = damp(b.out, i === this.pick ? 1 : 0, 9, dt);
      b.node.position.z = b.home + b.out * 0.15;
      b.node.rotation.x = b.out * 0.12;
    });

    // Drawn on twos while someone watches, less from across the room.
    this.frame += dt;
    if (this.frame < (active ? 1 / 24 : 1 / 8)) return;
    this.frame = 0;
    const { g } = this;
    g.setTransform(1, 0, 0, 1, 0, 0);
    if (this.since < 0.28) {
      for (let y = 0; y < CH; y += 5) {
        for (let x = 0; x < CW; x += 7) {
          const v = 14 + Math.random() * 130;
          g.fillStyle = `rgb(${v * 0.9},${v * 0.95},${v * 1.2})`;
          g.fillRect(x, y, 7, 5);
        }
      }
    } else if (this.pick < 0) {
      channels[this.channel].paint(g, this.since);
      if (this.since < 2.4) {
        g.font = '700 17px ui-monospace, monospace';
        g.textAlign = 'left';
        g.textBaseline = 'top';
        g.fillStyle = '#000';
        g.fillText(`CH ${this.channel + 1}`, 19, 19);
        g.fillStyle = '#7dffa0';
        g.fillText(`CH ${this.channel + 1}`, 17, 17);
      }
    } else {
      g.setTransform(CW / W, 0, 0, CH / H, 0, 0);
      const show = shows[this.pick];
      show.paint(g, time);
      g.fillStyle = 'rgba(0,0,0,.55)';
      g.fillRect(0, H - 38, W, 24);
      g.fillStyle = '#fff';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.font = `600 ${show.name.length > 24 ? 9.5 : 13}px ui-monospace, monospace`;
      g.fillText(show.name, W / 2, H - 26);
      g.setTransform(1, 0, 0, 1, 0, 0);
    }
    g.fillStyle = 'rgba(0,0,0,.2)';
    for (let y = 0; y < CH; y += 4) g.fillRect(0, y, CW, 1.4);
    this.texture.needsUpdate = true;
  }
}
