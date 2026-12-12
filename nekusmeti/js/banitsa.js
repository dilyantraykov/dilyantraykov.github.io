/**
 * Interactive top-down SVG Banitsa Tray ("Тава с баница").
 * Renders 10 clickable baked-pastry slices with spiral phyllo texture and smooth spin physics.
 */
import { sound } from './sound.js';

const SVG_NS = 'http://www.w3.org/2000/svg';
const CENTER = 220;
const TRAY_OUTER_R = 205;
const TRAY_INNER_R = 186;
const BANITSA_R = 178;
const SLICE_COUNT = 10;
const SLICE_ANGLE = 360 / SLICE_COUNT;

function degToRad(deg) {
  return (deg * Math.PI) / 180;
}

function polarToCartesian(cx, cy, r, angleDeg) {
  const rad = degToRad(angleDeg);
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function createSvgEl(tag, attrs = {}) {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    el.setAttribute(k, String(v));
  }
  return el;
}

export class BanitsaTray {
  constructor(containerEl, { onPickSlice }) {
    this.container = containerEl;
    this.onPickSlice = onPickSlice;
    this.currentRotation = 0;
    this.isSpinning = false;
    this.sliceElements = [];
    this.rotatorEl = null;

    this._render();
  }

  _render() {
    this.container.innerHTML = '';

    const svg = createSvgEl('svg', {
      viewBox: '0 0 440 440',
      class: 'banitsa-svg',
      role: 'group',
      'aria-label': 'Тава с 10 парчета баница',
    });

    // Definitions: warm baked pastry gradients & tray metal sheen
    const defs = createSvgEl('defs');
    defs.innerHTML = `
      <radialGradient id="trayMetal" cx="35%" cy="30%" r="70%">
        <stop offset="0%" stop-color="#7a5d4e" />
        <stop offset="55%" stop-color="#4e392e" />
        <stop offset="100%" stop-color="#2e2019" />
      </radialGradient>
      <radialGradient id="trayBed" cx="50%" cy="50%" r="55%">
        <stop offset="0%" stop-color="#3c2a21" />
        <stop offset="100%" stop-color="#251812" />
      </radialGradient>
      <radialGradient id="pastryBase" cx="42%" cy="38%" r="65%">
        <stop offset="0%" stop-color="#f5d089" />
        <stop offset="48%" stop-color="#df9f44" />
        <stop offset="85%" stop-color="#c37b25" />
        <stop offset="100%" stop-color="#9e5a16" />
      </radialGradient>
      <radialGradient id="pastryAlt" cx="45%" cy="42%" r="62%">
        <stop offset="0%" stop-color="#f2c87b" />
        <stop offset="50%" stop-color="#d79339" />
        <stop offset="86%" stop-color="#b86f1e" />
        <stop offset="100%" stop-color="#925013" />
      </radialGradient>
      <radialGradient id="centerSwirl" cx="40%" cy="35%" r="65%">
        <stop offset="0%" stop-color="#f7d797" />
        <stop offset="100%" stop-color="#c98028" />
      </radialGradient>
    `;
    svg.appendChild(defs);

    // Rotatable group (tray handles + rim + banitsa slices)
    const rotator = createSvgEl('g', { class: 'tray-rotator' });
    this.rotatorEl = rotator;

    // Two baking pan handles (left & right)
    const leftHandle = createSvgEl('path', {
      d: 'M 22 182 C 3 190, 3 250, 22 258 L 32 246 C 18 240, 18 200, 32 194 Z',
      fill: 'url(#trayMetal)',
      stroke: '#231610',
      'stroke-width': '2',
    });
    const rightHandle = createSvgEl('path', {
      d: 'M 418 182 C 437 190, 437 250, 418 258 L 408 246 C 422 240, 422 200, 408 194 Z',
      fill: 'url(#trayMetal)',
      stroke: '#231610',
      'stroke-width': '2',
    });
    rotator.appendChild(leftHandle);
    rotator.appendChild(rightHandle);

    // Outer metallic tray rim
    rotator.appendChild(createSvgEl('circle', {
      cx: CENTER,
      cy: CENTER,
      r: TRAY_OUTER_R,
      fill: 'url(#trayMetal)',
      stroke: '#2a1c15',
      'stroke-width': '3',
    }));

    // Subtle rim specular ring
    rotator.appendChild(createSvgEl('circle', {
      cx: CENTER,
      cy: CENTER,
      r: TRAY_OUTER_R - 7,
      fill: 'none',
      stroke: 'rgba(255, 232, 195, 0.25)',
      'stroke-width': '2',
    }));

    // Inner dark pan bed (visible slightly between slices)
    rotator.appendChild(createSvgEl('circle', {
      cx: CENTER,
      cy: CENTER,
      r: TRAY_INNER_R,
      fill: 'url(#trayBed)',
    }));

    // Build 10 clickable banitsa slices
    this.sliceElements = [];
    for (let i = 0; i < SLICE_COUNT; i++) {
      const startAngle = i * SLICE_ANGLE;
      const endAngle = startAngle + SLICE_ANGLE;
      const midAngle = startAngle + SLICE_ANGLE / 2;

      const sliceGroup = this._createSlice(i, startAngle, endAngle, midAngle);
      this.sliceElements.push(sliceGroup);
      rotator.appendChild(sliceGroup);
    }

    // Center golden swirl knot
    rotator.appendChild(createSvgEl('circle', {
      cx: CENTER,
      cy: CENTER,
      r: 22,
      fill: 'url(#centerSwirl)',
      stroke: '#8f4f15',
      'stroke-width': '2',
      'pointer-events': 'none',
    }));
    rotator.appendChild(createSvgEl('path', {
      d: 'M 212 220 C 212 212, 228 212, 228 220 C 228 226, 217 228, 216 221',
      fill: 'none',
      stroke: '#8a4c14',
      'stroke-width': '2',
      'stroke-linecap': 'round',
      'pointer-events': 'none',
    }));

    // Decorative little cornelian cherry bud ("дряново клонче") in the center
    rotator.appendChild(createSvgEl('path', {
      d: 'M 212 224 Q 220 218 232 212',
      fill: 'none',
      stroke: '#4e2f1e',
      'stroke-width': '2.4',
      'stroke-linecap': 'round',
      'pointer-events': 'none',
    }));
    rotator.appendChild(createSvgEl('circle', {
      cx: 232,
      cy: 212,
      r: 3.5,
      fill: '#7ea653',
      stroke: '#3a5722',
      'stroke-width': '1',
      'pointer-events': 'none',
    }));

    svg.appendChild(rotator);
    this.container.appendChild(svg);
  }

  _createSlice(index, startAngle, endAngle, midAngle) {
    // Small angular gap so cut lines look crisp
    const pad = 0.8;
    const a1 = startAngle + pad;
    const a2 = endAngle - pad;

    const p1 = polarToCartesian(CENTER, CENTER, BANITSA_R, a1);
    const p2 = polarToCartesian(CENTER, CENTER, BANITSA_R, a2);

    const g = createSvgEl('g', {
      class: 'banitsa-slice',
      role: 'button',
      tabindex: '0',
      'aria-label': `Парче баница ${index + 1}`,
      'data-slice': index,
    });

    // Outward pull vector for hover / pick
    const rad = degToRad(midAngle);
    const pullX = Math.cos(rad) * 11;
    const pullY = Math.sin(rad) * 11;
    g.dataset.pullX = pullX.toFixed(1);
    g.dataset.pullY = pullY.toFixed(1);

    // Main pastry wedge
    const wedgePath = [
      `M ${CENTER} ${CENTER}`,
      `L ${p1.x.toFixed(2)} ${p1.y.toFixed(2)}`,
      `A ${BANITSA_R} ${BANITSA_R} 0 0 1 ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`,
      'Z',
    ].join(' ');

    g.appendChild(createSvgEl('path', {
      d: wedgePath,
      fill: index % 2 === 0 ? 'url(#pastryBase)' : 'url(#pastryAlt)',
      stroke: '#7e4312',
      'stroke-width': '1.8',
      'stroke-linejoin': 'round',
    }));

    // Concentric phyllo pastry roll arcs (gives unmistakable "вита баница" texture)
    const arcRadii = [56, 92, 128, 158];
    arcRadii.forEach((r, idx) => {
      const arcStart = polarToCartesian(CENTER, CENTER, r, a1 + 2.5);
      const arcEnd = polarToCartesian(CENTER, CENTER, r, a2 - 2.5);
      const d = `M ${arcStart.x.toFixed(2)} ${arcStart.y.toFixed(2)} A ${r} ${r} 0 0 1 ${arcEnd.x.toFixed(2)} ${arcEnd.y.toFixed(2)}`;

      // Warm toasted shadow crease
      g.appendChild(createSvgEl('path', {
        d,
        fill: 'none',
        stroke: idx % 2 === 0 ? 'rgba(126, 67, 18, 0.45)' : 'rgba(155, 86, 22, 0.38)',
        'stroke-width': idx === 3 ? '3.5' : '2.6',
        'stroke-linecap': 'round',
      }));

      // Golden flaky highlight just inside
      const hlStart = polarToCartesian(CENTER, CENTER, r - 4, a1 + 3.5);
      const hlEnd = polarToCartesian(CENTER, CENTER, r - 4, a2 - 3.5);
      g.appendChild(createSvgEl('path', {
        d: `M ${hlStart.x.toFixed(2)} ${hlStart.y.toFixed(2)} A ${r - 4} ${r - 4} 0 0 1 ${hlEnd.x.toFixed(2)} ${hlEnd.y.toFixed(2)}`,
        fill: 'none',
        stroke: 'rgba(255, 236, 188, 0.42)',
        'stroke-width': '2',
        'stroke-linecap': 'round',
      }));
    });

    // Subtle toasted crust spots & cheese/egg glaze speckles
    const spots = [
      { r: 74, offset: -5, rx: 4, ry: 2.5 },
      { r: 112, offset: 6, rx: 5, ry: 3 },
      { r: 145, offset: -4, rx: 4.5, ry: 2.5 },
    ];
    for (const s of spots) {
      const pos = polarToCartesian(CENTER, CENTER, s.r, midAngle + s.offset);
      g.appendChild(createSvgEl('ellipse', {
        cx: pos.x.toFixed(1),
        cy: pos.y.toFixed(1),
        rx: s.rx,
        ry: s.ry,
        fill: 'rgba(138, 69, 14, 0.34)',
        transform: `rotate(${(midAngle + 90).toFixed(0)} ${pos.x.toFixed(1)} ${pos.y.toFixed(1)})`,
      }));
    }

    // Tiny peeking white folded fortune slip corner tucked into every slice
    const slipPos = polarToCartesian(CENTER, CENTER, 134, midAngle + (index % 2 === 0 ? 4 : -4));
    g.appendChild(createSvgEl('rect', {
      x: (slipPos.x - 5).toFixed(1),
      y: (slipPos.y - 3).toFixed(1),
      width: '10',
      height: '6',
      rx: '1.2',
      fill: '#fff9eb',
      stroke: '#c9a66b',
      'stroke-width': '0.9',
      transform: `rotate(${(midAngle + 35).toFixed(0)} ${slipPos.x.toFixed(1)} ${slipPos.y.toFixed(1)})`,
      opacity: '0.88',
    }));

    // Interactive hover pull
    g.addEventListener('mouseenter', () => {
      if (!this.isSpinning) {
        g.style.transform = `translate(${pullX}px, ${pullY}px)`;
      }
    });
    g.addEventListener('mouseleave', () => {
      if (!g.classList.contains('is-highlighted')) {
        g.style.transform = '';
      }
    });

    const handlePick = () => {
      if (this.isSpinning) return;
      this._pickSlice(index);
    };

    g.addEventListener('click', handlePick);
    g.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        handlePick();
      }
    });

    return g;
  }

  _clearHighlights() {
    for (const el of this.sliceElements) {
      el.classList.remove('is-highlighted');
      el.style.transform = '';
    }
  }

  _pickSlice(index) {
    this._clearHighlights();
    const el = this.sliceElements[index];
    if (el) {
      el.classList.add('is-highlighted', 'is-picked');
      el.style.transform = `translate(${el.dataset.pullX}px, ${el.dataset.pullY}px)`;
    }
    this.onPickSlice(index);
  }

  /**
   * Spins the tray ~3 full rotations and picks the slice landing at the bottom pointer (90°).
   */
  spin() {
    if (this.isSpinning) return;
    this.isSpinning = true;
    this._clearHighlights();

    // Choose a random winning slice and compute exact rotation so its center lands at 90° (bottom pointer)
    const targetIndex = Math.floor(Math.random() * SLICE_COUNT);
    const sliceMidAngle = targetIndex * SLICE_ANGLE + SLICE_ANGLE / 2;

    // We want (sliceMidAngle + finalRotation) % 360 === 90
    const desiredMod = (90 - sliceMidAngle + 360) % 360;
    const currentMod = ((this.currentRotation % 360) + 360) % 360;
    const deltaMod = (desiredMod - currentMod + 360) % 360;

    // 3 full turns + slight natural jitter within the slice (±6°)
    const jitter = (Math.random() - 0.5) * 12;
    const totalDelta = 360 * 3 + deltaMod + jitter;
    const startRotation = this.currentRotation;
    const endRotation = startRotation + totalDelta;

    const duration = 3100;
    const startTime = performance.now();
    let lastTickStep = 0;

    const easeOutQuart = (t) => 1 - Math.pow(1 - t, 4);

    const animate = (now) => {
      const elapsed = now - startTime;
      const progress = Math.min(elapsed / duration, 1);
      const eased = easeOutQuart(progress);
      const angle = startRotation + totalDelta * eased;

      this.rotatorEl.style.transform = `rotate(${angle.toFixed(2)}deg)`;

      // Play a subtle click each time a slice boundary passes the pointer
      const tickStep = Math.floor(angle / SLICE_ANGLE);
      if (tickStep !== lastTickStep) {
        lastTickStep = tickStep;
        sound.playTick(320 + (1 - progress) * 160, 0.045);
      }

      if (progress < 1) {
        requestAnimationFrame(animate);
      } else {
        this.currentRotation = endRotation;
        this.isSpinning = false;

        // Highlight landed slice, then reveal after a brief dramatic beat
        const landedEl = this.sliceElements[targetIndex];
        if (landedEl) {
          landedEl.classList.add('is-highlighted', 'is-picked');
          landedEl.style.transform = `translate(${landedEl.dataset.pullX}px, ${landedEl.dataset.pullY}px)`;
        }

        setTimeout(() => {
          this.onPickSlice(targetIndex);
        }, 420);
      }
    };

    requestAnimationFrame(animate);
  }
}
