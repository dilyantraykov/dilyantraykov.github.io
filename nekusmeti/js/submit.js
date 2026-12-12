/**
 * Handles visitor fortune suggestions (both inline pre-midnight form and post-midnight modal).
 * Submits anonymously to the configured Cloudflare Worker proxy, which opens a GitHub Issue.
 */
import { CONFIG } from './config.js';
import { sound } from './sound.js';

const LAST_SUBMIT_KEY = 'nekusmeti_last_submit';

function buildGithubIssueFallbackUrl(text, author) {
  const title = `Некъсмет: ${text.slice(0, 60)}${text.length > 60 ? '…' : ''}`;
  const body = [
    '### Текст на некъсмета',
    text,
    '',
    '### Предложено от',
    author || 'Анонимен',
    '',
    '---',
    '_Добавете етикет `approved`, за да влезе автоматично в баницата._',
  ].join('\n');

  const params = new URLSearchParams({
    title,
    body,
    labels: 'nekusmet-submission,pending',
  });
  return `https://github.com/${CONFIG.githubRepo}/issues/new?${params.toString()}`;
}

function showFeedback(el, type, htmlMessage) {
  el.className = `form-feedback ${type}`;
  el.innerHTML = htmlMessage;
  el.classList.remove('hidden');
}

function wireForm(form, { onSuccess }) {
  if (!form) return;

  const textarea = form.querySelector('textarea[name="text"]');
  const authorInput = form.querySelector('input[name="author"]');
  const hpInput = form.querySelector('input[name="website"]');
  const feedbackEl = form.querySelector('.form-feedback');
  const submitBtn = form.querySelector('button[type="submit"]');
  const counterEl = form.querySelector('.char-counter');

  // Live character counter
  if (textarea && counterEl) {
    const updateCounter = () => {
      const len = textarea.value.length;
      counterEl.textContent = `${len} / ${CONFIG.maxFortuneLength}`;
      counterEl.classList.toggle('near-limit', len >= CONFIG.maxFortuneLength - 25);
    };
    textarea.addEventListener('input', updateCounter);
    updateCounter();
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    feedbackEl.classList.add('hidden');

    const text = (textarea?.value || '').trim();
    const author = (authorInput?.value || '').trim();
    const website = (hpInput?.value || '').trim();

    // Honeypot check (silently pretend success for bots)
    if (website) {
      form.reset();
      showFeedback(feedbackEl, 'success', 'Благодарим! Предложението ти беше изпратено.');
      return;
    }

    if (text.length < CONFIG.minFortuneLength) {
      showFeedback(
        feedbackEl,
        'error',
        `Некъсметът е твърде кратък — напиши поне ${CONFIG.minFortuneLength} символа.`
      );
      textarea?.focus();
      return;
    }

    if (text.length > CONFIG.maxFortuneLength) {
      showFeedback(
        feedbackEl,
        'error',
        `Некъсметът може да е най-много ${CONFIG.maxFortuneLength} символа.`
      );
      textarea?.focus();
      return;
    }

    // Simple client-side cooldown to prevent accidental double-submits
    const lastSubmit = Number(localStorage.getItem(LAST_SUBMIT_KEY) || 0);
    const remainingMs = CONFIG.submitCooldownMs - (Date.now() - lastSubmit);
    if (remainingMs > 0) {
      const secs = Math.ceil(remainingMs / 1000);
      showFeedback(
        feedbackEl,
        'info',
        `Изчакай още ${secs} сек. преди да пуснеш следващ некъсмет.`
      );
      return;
    }

    // If Cloudflare Worker isn't configured yet, offer a clean GitHub Issue fallback link
    if (!CONFIG.workerUrl) {
      const ghUrl = buildGithubIssueFallbackUrl(text, author);
      showFeedback(
        feedbackEl,
        'info',
        `Формата още не е свързана с Cloudflare Worker (виж <code>js/config.js</code>). ` +
          `Можеш да изпратиш директно през <a href="${ghUrl}" target="_blank" rel="noopener">GitHub Issues →</a>`
      );
      return;
    }

    const originalBtnHtml = submitBtn.innerHTML;
    submitBtn.disabled = true;
    submitBtn.textContent = 'Изпращане…';

    try {
      const res = await fetch(CONFIG.workerUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text,
          author: author || null,
          website,
        }),
      });

      const payload = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(payload.error || 'Възникна грешка при изпращането. Опитай отново.');
      }

      localStorage.setItem(LAST_SUBMIT_KEY, String(Date.now()));
      form.reset();
      if (counterEl) {
        counterEl.textContent = `0 / ${CONFIG.maxFortuneLength}`;
        counterEl.classList.remove('near-limit');
      }

      sound.playSuccess();
      showFeedback(
        feedbackEl,
        'success',
        '🎉 Благодарим! Некъсметът ти беше изпратен за одобрение и скоро ще влезе в баницата!'
      );
      if (onSuccess) onSuccess();
    } catch (err) {
      showFeedback(
        feedbackEl,
        'error',
        err.message || 'Не успяхме да изпратим предложението. Провери връзката и опитай пак.'
      );
    } finally {
      submitBtn.disabled = false;
      submitBtn.innerHTML = originalBtnHtml;
    }
  });
}

export function initSubmitForms({ onSuccess } = {}) {
  wireForm(document.getElementById('inline-submit-form'), { onSuccess });
  wireForm(document.getElementById('modal-submit-form'), { onSuccess });
}
