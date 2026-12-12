/**
 * Interactive top-down SVG Banitsa Tray ("Тава с баница").
 * Uses the illustrated top-down Bulgarian spiral banitsa sliced into 10 clickable SVG wedges
 * with radial pull-out hover/pick effects and smooth 3-rotation spin physics.
 */
import { sound } from './sound.js';

const SVG_NS = 'http://www.w3.org/2000/svg';
const CENTER = 220;
const PAN_CLIP_R = 191;
const SLICE_R = 174;
const SLICE_COUNT = 10;
const SLICE_ANGLE = 360 / SLICE_COUNT;
const TRAY_IMAGE_URL = './images/banitsa-tray.jpg';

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
      'aria-label': 'Тава с 10 парчета вита баница',
    });

    const defs = createSvgEl('defs');

    // Pan handle metallic gradient + dark baking pan bed gradient
    defs.innerHTML = `
      <radialGradient id="trayHandleMetal" cx="35%" cy="30%" r="70%">
        <stop offset="0%" stop-color="#6b564a" />
        <stop offset="60%" stop-color="#403129" />
        <stop offset="100%" stop-color="#221914" />
      </radialGradient>
      <radialGradient id="trayBedDark" cx="50%" cy="50%" r="55%">
        <stop offset="0%" stop-color="#36261d" />
        <stop offset="100%" stop-color="#1e140f" />
      </radialGradient>
      <clipPath id="panOuterClip">
        <circle cx="${CENTER}" cy="${CENTER}" r="${PAN_CLIP_R}" />
      </clipPath>
    `;

    // Pre-create 10 wedge clipPaths for each slice of the real banitsa illustration
    for (let i = 0; i < SLICE_COUNT; i++) {
      const a1 = i * SLICE_ANGLE + 0.45;
      const a2 = (i + 1) * SLICE_ANGLE - 0.45;
      const p1 = polarToCartesian(CENTER, CENTER, SLICE_R, a1);
      const p2 = polarToCartesian(CENTER, CENTER, SLICE_R, a2);
      const wedgeD = [
        `M ${CENTER} ${CENTER}`,
        `L ${p1.x.toFixed(2)} ${p1.y.toFixed(2)}`,
        `A ${SLICE_R} ${SLICE_R} 0 0 1 ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`,
        'Z',
      ].join(' ');

      const cp = createSvgEl('clipPath', { id: `banitsa-slice-clip-${i}` });
      cp.appendChild(createSvgEl('path', { d: wedgeD }));
      defs.appendChild(cp);
    }

    svg.appendChild(defs);

    // Rotatable group (pan handles + rustic rim + dark pan bed + 10 clickable banitsa slices)
    const rotator = createSvgEl('g', { class: 'tray-rotator' });
    this.rotatorEl = rotator;

    // Two rustic baking pan handles (left & right) so spinning feels extra tactile
    rotator.appendChild(createSvgEl('path', {
      d: 'M 33 184 C 13 192, 13 248, 33 256 L 42 245 C 28 239, 28 201, 42 195 Z',
      fill: 'url(#trayHandleMetal)',
      stroke: '#1c1410',
      'stroke-width': '2',
    }));
    rotator.appendChild(createSvgEl('path', {
      d: 'M 407 184 C 427 192, 427 248, 407 256 L 398 245 C 412 239, 412 201, 398 195 Z',
      fill: 'url(#trayHandleMetal)',
      stroke: '#1c1410',
      'stroke-width': '2',
    }));

    // Real rustic metal pan rim from the illustration (clipped cleanly to the circular pan)
    rotator.appendChild(createSvgEl('image', {
      href: TRAY_IMAGE_URL,
      x: 0,
      y: 0,
      width: 440,
      height: 440,
      'clip-path': 'url(#panOuterClip)',
      preserveAspectRatio: 'xMidYMid slice',
    }));

    // Dark pan bed behind the slices (becomes subtly visible when a slice pulls out!)
    rotator.appendChild(createSvgEl('circle', {
      cx: CENTER,
      cy: CENTER,
      r: SLICE_R,
      fill: 'url(#trayBedDark)',
    }));

    // Build 10 clickable banitsa slices clipped from the real illustration
    this.sliceElements = [];
    for (let i = 0; i < SLICE_COUNT; i++) {
      const startAngle = i * SLICE_ANGLE;
      const endAngle = startAngle + SLICE_ANGLE;
      const midAngle = startAngle + SLICE_ANGLE / 2;

      const sliceGroup = this._createSlice(i, startAngle, endAngle, midAngle);
      this.sliceElements.push(sliceGroup);
      rotator.appendChild(sliceGroup);
    }

    svg.appendChild(rotator);
    this.container.appendChild(svg);
  }

  _createSlice(index, startAngle, endAngle, midAngle) {
    const a1 = startAngle + 0.45;
    const a2 = endAngle - 0.45;
    const p1 = polarToCartesian(CENTER, CENTER, SLICE_R, a1);
    const p2 = polarToCartesian(CENTER, CENTER, SLICE_R, a2);

    const wedgePath = [
      `M ${CENTER} ${CENTER}`,
      `L ${p1.x.toFixed(2)} ${p1.y.toFixed(2)}`,
      `A ${SLICE_R} ${SLICE_R} 0 0 1 ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`,
      'Z',
    ].join(' ');

    const g = createSvgEl('g', {
      class: 'banitsa-slice',
      role: 'button',
      tabindex: '0',
      'aria-label': `Парче баница ${index + 1}`,
      'data-slice': index,
    });

    // Outward radial pull vector on hover / pick
    const rad = degToRad(midAngle);
    const pullX = Math.cos(rad) * 12;
    const pullY = Math.sin(rad) * 12;
    g.dataset.pullX = pullX.toFixed(1);
    g.dataset.pullY = pullY.toFixed(1);

    // Real illustrated banitsa wedge
    g.appendChild(createSvgEl('image', {
      href: TRAY_IMAGE_URL,
      x: 0,
      y: 0,
      width: 440,
      height: 440,
      'clip-path': `url(#banitsa-slice-clip-${index})`,
      preserveAspectRatio: 'xMidYMid slice',
    }));

    // Subtle knife-cut outline so each of the 10 pieces reads clearly as clickable
    g.appendChild(createSvgEl('path', {
      d: wedgePath,
      fill: 'transparent',
      stroke: 'rgba(58, 28, 10, 0.48)',
      'stroke-width': '1.6',
      'stroke-linejoin': 'round',
    }));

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

    const targetIndex = Math.floor(Math.random() * SLICE_COUNT);
    const sliceMidAngle = targetIndex * SLICE_ANGLE + SLICE_ANGLE / 2;

    // Ensure (sliceMidAngle + finalRotation) % 360 === 90 (bottom pointer)
    const desiredMod = (90 - sliceMidAngle + 360) % 360;
    const currentMod = ((this.currentRotation % 360) + 360) % 360;
    const deltaMod = (desiredMod - currentMod + 360) % 360;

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
