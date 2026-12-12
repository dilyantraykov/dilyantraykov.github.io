/**
 * Main application controller for "Баница с НЕкъсмети".
 */
import { CONFIG } from './config.js?v=2';
import { BanitsaTray } from './banitsa.js?v=2';
import { MidnightGate } from './gate.js?v=2';
import { sound } from './sound.js?v=2';
import { generateShareCard } from './share-card.js?v=2';
import { initSubmitForms } from './submit.js?v=2';

const STORAGE_FIRST_KEY = `nekusmet_first_${CONFIG.targetYear}`;
const STORAGE_DRAWS_KEY = `nekusmet_draws_${CONFIG.targetYear}`;

const FALLBACK_FORTUNES = [
  {
    id: 'fallback-1',
    text: 'През новата година постоянно ще се озоваваш без тоалетна хартия.',
    author: null,
  },
  {
    id: 'fallback-2',
    text: 'Ще се озовеш на трудовата борса!',
    author: null,
  },
];

const SNEAK_TEASES = [
  'Ей, лакомник! Некъсметът не се сменя… ама хайде, вземи си още един!',
  'Пробваш да избягаш от съдбата, а? Добре, ето ти резервен некъсмет!',
  'Още едно парче?! Баницата не е бездънна, но некъсметите са!',
  'Лакомията се наказва с двоен некъсмет… но ти си знаеш!',
  'Добре де, взимай си още едно, но после не се оплаквай на Топлофикация!',
];

class App {
  constructor() {
    this.fortunes = [];
    this.remainingPool = [];
    this.currentFortune = null;
    this.currentShareBlob = null;
    this.currentShareDataUrl = null;
    this.tray = null;
    this.toastTimer = null;

    this.els = {
      heroYear: document.getElementById('hero-year'),
      ovenCount: document.getElementById('oven-fortune-count'),
      footerCount: document.getElementById('footer-count'),
      soundToggleBtn: document.getElementById('sound-toggle-btn'),
      soundIcon: document.getElementById('sound-icon'),
      banitsaContainer: document.getElementById('banitsa-container'),
      spinBtn: document.getElementById('spin-tray-btn'),
      savedBanner: document.getElementById('saved-fortune-banner'),
      savedPreview: document.getElementById('saved-fortune-preview'),
      viewSavedBtn: document.getElementById('view-saved-btn'),
      fortuneModal: document.getElementById('fortune-modal'),
      paperSlip: document.getElementById('paper-slip'),
      teaseBanner: document.getElementById('tease-banner'),
      teaseText: document.getElementById('tease-text'),
      fortuneText: document.getElementById('fortune-text'),
      fortuneAuthor: document.getElementById('fortune-author'),
      shareCardBtn: document.getElementById('share-card-btn'),
      copyFortuneBtn: document.getElementById('copy-fortune-btn'),
      sneakAnotherBtn: document.getElementById('sneak-another-btn'),
      shareModal: document.getElementById('share-modal'),
      shareCardImg: document.getElementById('share-card-img'),
      nativeShareBtn: document.getElementById('native-share-btn'),
      downloadCardBtn: document.getElementById('download-card-btn'),
      submitModal: document.getElementById('submit-modal'),
      openSubmitModalBtn: document.getElementById('open-submit-modal-btn'),
      bottomSubmitBtn: document.getElementById('bottom-submit-btn'),
      toast: document.getElementById('toast'),
    };
  }

  async init() {
    this._applyYear();
    this._initSoundToggle();
    this._initModals();
    initSubmitForms({
      onSuccess: () => {
        this.showToast('Некъсметът е изпратен за одобрение!');
      },
    });

    await this._loadFortunes();

    // Initialize interactive SVG banitsa tray
    this.tray = new BanitsaTray(this.els.banitsaContainer, {
      onPickSlice: () => this._handleDrawFortune(),
    });

    this.els.spinBtn.addEventListener('click', () => {
      if (this.tray.isSpinning) return;
      this.els.spinBtn.disabled = true;
      this.els.spinBtn.classList.add('btn-spinning');
      this.tray.spin();
      window.setTimeout(() => {
        this.els.spinBtn.disabled = false;
        this.els.spinBtn.classList.remove('btn-spinning');
      }, 3550);
    });

    // Returning visitor banner
    this._syncSavedBanner();
    this.els.viewSavedBtn.addEventListener('click', () => {
      const saved = this._getSavedFirstFortune();
      if (saved) {
        this._showFortuneModal(saved, { isSneak: false });
      }
    });

    // Fortune modal actions
    this.els.copyFortuneBtn.addEventListener('click', () => this._copyCurrentFortune());
    this.els.shareCardBtn.addEventListener('click', () => this._openShareModal());
    this.els.sneakAnotherBtn.addEventListener('click', () => {
      this._closeModal('fortune-modal');
      window.setTimeout(() => this._handleDrawFortune(), 220);
    });

    // Share modal actions
    this.els.downloadCardBtn.addEventListener('click', () => this._downloadShareCard());
    this.els.nativeShareBtn.addEventListener('click', () => this._nativeShareCard());

    // Submit modal openers (if present)
    if (this.els.openSubmitModalBtn) {
      this.els.openSubmitModalBtn.addEventListener('click', () => this._openModal('submit-modal'));
    }
    if (this.els.bottomSubmitBtn) {
      this.els.bottomSubmitBtn.addEventListener('click', () => this._openModal('submit-modal'));
    }

    // Start pre-midnight countdown gate
    const gate = new MidnightGate({
      onModeChange: (mode, { justUnlocked }) => {
        if (justUnlocked) {
          this.showToast(`🎉 Честита Нова ${CONFIG.targetYear} година! Баницата е готова!`);
        }
      },
    });
    gate.start();
  }

  _applyYear() {
    if (this.els.heroYear) this.els.heroYear.textContent = String(CONFIG.targetYear);
    document.querySelectorAll('.slip-year').forEach((el) => {
      el.textContent = String(CONFIG.targetYear);
    });
  }

  async _loadFortunes() {
    try {
      const res = await fetch(CONFIG.fortunesPath, { cache: 'no-cache' });
      if (!res.ok) throw new Error('Failed to load fortunes.json');
      const data = await res.json();
      this.fortunes = Array.isArray(data.fortunes) && data.fortunes.length
        ? data.fortunes
        : FALLBACK_FORTUNES;
    } catch {
      this.fortunes = FALLBACK_FORTUNES;
    }

    this._refillPool();
    const count = String(this.fortunes.length);
    if (this.els.ovenCount) this.els.ovenCount.textContent = count;
    if (this.els.footerCount) this.els.footerCount.textContent = count;
  }

  _refillPool(excludeId = null) {
    this.remainingPool = [...this.fortunes];
    // Fisher-Yates shuffle
    for (let i = this.remainingPool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [this.remainingPool[i], this.remainingPool[j]] = [
        this.remainingPool[j],
        this.remainingPool[i],
      ];
    }
    if (excludeId && this.remainingPool.length > 1 && this.remainingPool[0].id === excludeId) {
      const first = this.remainingPool.shift();
      this.remainingPool.push(first);
    }
  }

  _getSavedFirstFortune() {
    try {
      const raw = localStorage.getItem(STORAGE_FIRST_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  _getDrawCount() {
    return Number(localStorage.getItem(STORAGE_DRAWS_KEY) || 0);
  }

  _syncSavedBanner() {
    const saved = this._getSavedFirstFortune();
    if (saved && saved.text) {
      this.els.savedPreview.textContent = `„${saved.text}“`;
      this.els.savedBanner.classList.remove('hidden');
    } else {
      this.els.savedBanner.classList.add('hidden');
    }
  }

  _handleDrawFortune() {
    if (!this.remainingPool.length) {
      this._refillPool(this.currentFortune?.id);
    }
    const fortune = this.remainingPool.shift();
    const previousDraws = this._getDrawCount();
    const newDrawCount = previousDraws + 1;

    localStorage.setItem(STORAGE_DRAWS_KEY, String(newDrawCount));
    if (!this._getSavedFirstFortune()) {
      localStorage.setItem(STORAGE_FIRST_KEY, JSON.stringify(fortune));
      this._syncSavedBanner();
    }

    this._showFortuneModal(fortune, {
      isSneak: previousDraws >= 1,
      drawNumber: newDrawCount,
    });
  }

  _showFortuneModal(fortune, { isSneak = false, drawNumber = 1 } = {}) {
    this.currentFortune = fortune;
    this.els.fortuneText.textContent = `„${fortune.text}“`;

    if (fortune.author) {
      this.els.fortuneAuthor.textContent = `— Предложено от ${fortune.author}`;
      this.els.fortuneAuthor.classList.remove('hidden');
    } else {
      this.els.fortuneAuthor.classList.add('hidden');
    }

    if (isSneak) {
      const tease = SNEAK_TEASES[(drawNumber - 2) % SNEAK_TEASES.length];
      this.els.teaseText.textContent = tease;
      this.els.teaseBanner.classList.remove('hidden');
    } else {
      this.els.teaseBanner.classList.add('hidden');
    }

    // Re-trigger paper slip unfold animation
    this.els.paperSlip.classList.remove('animate-unfold');
    void this.els.paperSlip.offsetWidth;
    this.els.paperSlip.classList.add('animate-unfold');

    sound.playPaperUnfold();
    window.setTimeout(() => sound.playRevealChime(), 160);

    this._openModal('fortune-modal');
  }

  async _copyCurrentFortune() {
    if (!this.currentFortune) return;
    const authorLine = this.currentFortune.author
      ? `\n(Предложено от ${this.currentFortune.author})`
      : '';
    const shareText = `🥧 Моят НЕкъсмет за ${CONFIG.targetYear}:\n„${this.currentFortune.text}“${authorLine}\n\nИзтегли си парче: https://${CONFIG.siteDisplayUrl}`;

    try {
      await navigator.clipboard.writeText(shareText);
      this.showToast('Копирано! Пращай го на приятели.');
    } catch {
      this.showToast('Не успяхме да копираме автоматично.');
    }
  }

  async _openShareModal() {
    if (!this.currentFortune) return;
    this.els.shareCardBtn.disabled = true;

    try {
      const { blob, dataUrl } = await generateShareCard(this.currentFortune);
      this.currentShareBlob = blob;
      this.currentShareDataUrl = dataUrl;
      this.els.shareCardImg.src = dataUrl;

      // Show native Web Share button if the browser supports sharing PNG files
      const canNativeShare =
        typeof navigator.canShare === 'function' &&
        blob &&
        navigator.canShare({
          files: [new File([blob], `nekusmet-${CONFIG.targetYear}.png`, { type: 'image/png' })],
        });
      this.els.nativeShareBtn.classList.toggle('hidden', !canNativeShare);

      this._openModal('share-modal');
    } catch {
      this.showToast('Грешка при генериране на картичката.');
    } finally {
      this.els.shareCardBtn.disabled = false;
    }
  }

  _downloadShareCard() {
    if (!this.currentShareDataUrl) return;
    const link = document.createElement('a');
    link.href = this.currentShareDataUrl;
    link.download = `nekusmet-${CONFIG.targetYear}.png`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    this.showToast('Картичката е изтеглена!');
  }

  async _nativeShareCard() {
    if (!this.currentShareBlob || !this.currentFortune) return;
    const file = new File([this.currentShareBlob], `nekusmet-${CONFIG.targetYear}.png`, {
      type: 'image/png',
    });

    try {
      await navigator.share({
        title: `Баница с НЕкъсмети ${CONFIG.targetYear}`,
        text: `Моят НЕкъсмет: „${this.currentFortune.text}“`,
        files: [file],
      });
    } catch (err) {
      if (err && err.name !== 'AbortError') {
        this._downloadShareCard();
      }
    }
  }

  _initSoundToggle() {
    if (!this.els.soundToggleBtn || !this.els.soundIcon) return;

    const syncIcon = () => {
      const muted = sound.isMuted();
      this.els.soundIcon.textContent = muted ? '🔇' : '🔊';
      this.els.soundToggleBtn.setAttribute('aria-pressed', String(muted));
      this.els.soundToggleBtn.title = muted ? 'Включи звука' : 'Изключи звука';
    };
    syncIcon();

    this.els.soundToggleBtn.addEventListener('click', () => {
      sound.toggleMute();
      syncIcon();
    });
  }

  _initModals() {
    document.querySelectorAll('[data-close-modal]').forEach((btn) => {
      btn.addEventListener('click', () => this._closeModal(btn.dataset.closeModal));
    });

    document.querySelectorAll('.modal-backdrop').forEach((backdrop) => {
      backdrop.addEventListener('click', (e) => {
        if (e.target === backdrop) {
          this._closeModal(backdrop.id);
        }
      });
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        ['share-modal', 'submit-modal', 'fortune-modal'].forEach((id) => {
          const el = document.getElementById(id);
          if (el && !el.classList.contains('hidden')) {
            this._closeModal(id);
          }
        });
      }
    });
  }

  _openModal(id) {
    const el = document.getElementById(id);
    if (el) el.classList.remove('hidden');
  }

  _closeModal(id) {
    const el = document.getElementById(id);
    if (el) el.classList.add('hidden');
  }

  showToast(message) {
    this.els.toast.textContent = message;
    this.els.toast.classList.remove('hidden');
    window.clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => {
      this.els.toast.classList.add('hidden');
    }, 3200);
  }
}

document.addEventListener('DOMContentLoaded', () => {
  const app = new App();
  app.init();
});
