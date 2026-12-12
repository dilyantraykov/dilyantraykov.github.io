/**
 * Pre-midnight gate ("Баницата се пече!") & owner preview controls.
 * Hides the interactive tray until CONFIG.unlockAt (Jan 1, 00:00 Bulgarian time),
 * automatically unlocks live at midnight, and provides a preview toolbar for the owner.
 */
import { CONFIG } from './config.js';
import { sound } from './sound.js';

function pad2(n) {
  return String(Math.max(0, Math.floor(n))).padStart(2, '0');
}

export class MidnightGate {
  constructor({ onModeChange }) {
    this.onModeChange = onModeChange;
    this.unlockTimestamp = Date.parse(CONFIG.unlockAt);
    this.overrideMode = null; // null | 'locked' | 'unlocked'
    this.tempUnlockTimestamp = null;
    this.timerId = null;
    this.currentMode = null;

    this.els = {
      lockedView: document.getElementById('locked-view'),
      unlockedView: document.getElementById('unlocked-view'),
      topSubmitBtn: document.getElementById('open-submit-modal-btn'),
      heroSubtitle: document.getElementById('hero-subtitle'),
      days: document.getElementById('cd-days'),
      hours: document.getElementById('cd-hours'),
      minutes: document.getElementById('cd-minutes'),
      seconds: document.getElementById('cd-seconds'),
      previewBar: document.getElementById('preview-bar'),
      previewLockedBtn: document.getElementById('preview-locked-btn'),
      previewUnlockedBtn: document.getElementById('preview-unlocked-btn'),
      previewCountdownBtn: document.getElementById('preview-countdown-btn'),
      previewHideBtn: document.getElementById('preview-hide-btn'),
    };

    this.previewEnabled = this._detectPreviewAccess();
  }

  _detectPreviewAccess() {
    const params = new URLSearchParams(window.location.search);
    const previewParam = params.get('preview');
    const isLocalhost =
      window.location.hostname === 'localhost' ||
      window.location.hostname === '127.0.0.1' ||
      window.location.protocol === 'file:';

    if (previewParam && previewParam === CONFIG.previewKey) {
      // Explicit ?preview=<key> opens straight into the unlocked tray so you can inspect it immediately
      this.overrideMode = 'unlocked';
      return true;
    }

    if (isLocalhost) {
      const modeParam = params.get('mode');
      if (modeParam === 'locked' || modeParam === 'unlocked') {
        this.overrideMode = modeParam;
      }
      return true;
    }

    return false;
  }

  start() {
    if (this.previewEnabled) {
      this._initPreviewBar();
    }

    this._tick(false);
    this.timerId = window.setInterval(() => this._tick(true), 1000);
  }

  _initPreviewBar() {
    this.els.previewBar.classList.remove('hidden');

    this.els.previewLockedBtn.addEventListener('click', () => {
      this.tempUnlockTimestamp = null;
      this.overrideMode = 'locked';
      this._tick(false);
    });

    this.els.previewUnlockedBtn.addEventListener('click', () => {
      this.tempUnlockTimestamp = null;
      this.overrideMode = 'unlocked';
      this._tick(false);
    });

    this.els.previewCountdownBtn.addEventListener('click', () => {
      // Simulate being 3 seconds before midnight to test the live auto-unlock!
      this.overrideMode = null;
      this.tempUnlockTimestamp = Date.now() + 3500;
      this._tick(false);
    });

    this.els.previewHideBtn.addEventListener('click', () => {
      this.els.previewBar.classList.add('hidden');
    });
  }

  _getEffectiveTargetTime() {
    return this.tempUnlockTimestamp ?? this.unlockTimestamp;
  }

  _tick(allowUnlockSound) {
    const target = this._getEffectiveTargetTime();
    const diffMs = target - Date.now();

    let desiredMode;
    if (this.overrideMode) {
      desiredMode = this.overrideMode;
    } else {
      desiredMode = diffMs <= 0 ? 'unlocked' : 'locked';
    }

    // Update countdown numbers whenever we're showing the locked view
    if (desiredMode === 'locked') {
      const displayDiff = Math.max(0, (this.overrideMode === 'locked' ? this.unlockTimestamp : target) - Date.now());
      const totalSeconds = Math.floor(displayDiff / 1000);
      const days = Math.floor(totalSeconds / 86400);
      const hours = Math.floor((totalSeconds % 86400) / 3600);
      const minutes = Math.floor((totalSeconds % 3600) / 60);
      const seconds = totalSeconds % 60;

      this.els.days.textContent = pad2(days);
      this.els.hours.textContent = pad2(hours);
      this.els.minutes.textContent = pad2(minutes);
      this.els.seconds.textContent = pad2(seconds);
    }

    if (desiredMode !== this.currentMode) {
      const wasLocked = this.currentMode === 'locked';
      this.currentMode = desiredMode;
      this._applyMode(desiredMode);

      if (wasLocked && desiredMode === 'unlocked' && allowUnlockSound) {
        sound.playSuccess();
      }
      if (this.onModeChange) {
        this.onModeChange(desiredMode, { justUnlocked: wasLocked && desiredMode === 'unlocked' });
      }
    }

    // Sync active state on preview buttons
    if (this.previewEnabled) {
      this.els.previewLockedBtn.classList.toggle('active', desiredMode === 'locked');
      this.els.previewUnlockedBtn.classList.toggle('active', desiredMode === 'unlocked');
    }
  }

  _applyMode(mode) {
    const isUnlocked = mode === 'unlocked';
    this.els.lockedView.classList.toggle('hidden', isUnlocked);
    this.els.unlockedView.classList.toggle('hidden', !isUnlocked);
    if (this.els.topSubmitBtn) {
      this.els.topSubmitBtn.classList.toggle('hidden', !isUnlocked);
    }

    if (this.els.heroSubtitle) {
      this.els.heroSubtitle.textContent = isUnlocked
        ? 'Завърти тавата, дръпни парче и виж какви некъсмети те чакат през новата година.'
        : 'Подпъхни своят некъсмет в баницата преди полунощ на 31 декември!';
    }
  }
}
