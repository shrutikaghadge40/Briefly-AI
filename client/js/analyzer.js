/* ==========================================================================
   Briefly AI – Request Analyzer View
   ========================================================================== */
(function (global) {
  'use strict';

  const { escapeHtml, showToast } = global.BrieflyAPI;

  const EXAMPLES = [
    {
      label: 'Vague Website Request',
      text: 'Build a modern website quickly. We will send the photos.'
    },
    {
      label: 'Negation + Uncertainty',
      text: 'We need a simple business website with five pages: Home page, About page, Services page, Contact page, and Gallery page. We need a login and registration system and a contact form. No payment integration is needed. Maybe we will add a blog later. Budget is Rs 25,000. We want it ASAP.'
    },
    {
      label: 'Contradiction Test',
      text: 'Build an attractive portfolio website. The website should have five pages including Home page and Contact page. The website must be a single page. Need payment integration. Actually no payment integration is required. Budget is Rs 15,000. We will share the logo soon.'
    }
  ];

  function renderAnalyzer(container, state, callbacks) {
    const currentText = state.draftRequestText || '';

    container.innerHTML = `
      <div class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">Analyze a Client Project Request</h2>
            <p class="card-subtitle">Paste an informal email, chat message, or project note. Briefly AI separates Confirmed, Unclear, Missing, and Excluded details without inventing requirements.</p>
          </div>
          <div style="display:flex; flex-wrap:wrap; gap:8px;">
            <button type="button" class="btn btn-secondary btn-sm" id="btn-load-example">Example Request</button>
            <button type="button" class="btn btn-ghost btn-sm" id="btn-clear-request">Clear</button>
          </div>
        </div>

        <div style="display:flex; flex-wrap:wrap; gap:8px; margin-bottom:14px;">
          ${EXAMPLES.map(
            (ex, i) => `
              <button type="button" class="filter-pill" data-example-idx="${i}">
                ${escapeHtml(ex.label)}
              </button>
            `
          ).join('')}
        </div>

        <label class="field-label" for="analyzer-textarea">Client Request Text</label>
        <textarea
          id="analyzer-textarea"
          class="textarea textarea-lg"
          maxlength="20000"
          placeholder="Example: Build a modern website quickly. We need a login and registration system and a contact form. No payment integration is needed. We will send the photos."
        >${escapeHtml(currentText)}</textarea>

        <div style="display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:10px; margin-top:10px;">
          <span class="field-hint" id="analyzer-char-count">${currentText.length} / 20,000 characters</span>
          <span class="field-hint">Privacy: Request text is never logged or used to train AI models.</span>
        </div>

        <div id="analyzer-error" class="alert alert-danger hidden" style="margin-top:14px;"></div>

        <div style="display:flex; flex-wrap:wrap; align-items:center; gap:12px; margin-top:18px;">
          <button type="button" class="btn btn-primary btn-lg" id="btn-analyze-submit">
            Analyze Request
          </button>
          <span class="field-hint" id="analyzer-loading" style="display:none; align-items:center; gap:8px;">
            <span class="spinner spinner-dark"></span>
            Running rule engine &amp; Quote Lock verification...
          </span>
        </div>
      </div>

      <div class="grid-3" style="margin-top:20px;">
        <div class="card" style="padding:18px;">
          <span class="badge badge-confirmed" style="margin-bottom:8px;">Confirmed</span>
          <p class="card-subtitle">Explicit requirements backed by verbatim source quotes verified by Quote Lock.</p>
        </div>
        <div class="card" style="padding:18px;">
          <span class="badge badge-unclear" style="margin-bottom:8px;">Unclear</span>
          <p class="card-subtitle">Vague terms like "modern", "quickly", or tentative phrases like "maybe later".</p>
        </div>
        <div class="card" style="padding:18px;">
          <span class="badge badge-missing" style="margin-bottom:8px;">Missing</span>
          <p class="card-subtitle">Essential project details not supplied — such as deadline, budget, or completion criteria.</p>
        </div>
      </div>
    `;

    const textarea = container.querySelector('#analyzer-textarea');
    const counter = container.querySelector('#analyzer-char-count');
    const errorBox = container.querySelector('#analyzer-error');
    const submitBtn = container.querySelector('#btn-analyze-submit');
    const loadingEl = container.querySelector('#analyzer-loading');

    const updateCount = () => {
      const len = textarea.value.length;
      counter.textContent = `${len.toLocaleString()} / 20,000 characters`;
      state.draftRequestText = textarea.value;
    };

    textarea.addEventListener('input', () => {
      updateCount();
      errorBox.classList.add('hidden');
    });

    container.querySelector('#btn-load-example').addEventListener('click', () => {
      textarea.value = EXAMPLES[1].text;
      updateCount();
      showToast('Loaded sample client request.', 'info');
    });

    container.querySelectorAll('[data-example-idx]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = parseInt(btn.getAttribute('data-example-idx'), 10);
        textarea.value = EXAMPLES[idx].text;
        updateCount();
        errorBox.classList.add('hidden');
      });
    });

    container.querySelector('#btn-clear-request').addEventListener('click', () => {
      textarea.value = '';
      updateCount();
      errorBox.classList.add('hidden');
      textarea.focus();
    });

    submitBtn.addEventListener('click', async () => {
      const text = textarea.value.trim();
      if (!text) {
        errorBox.textContent = 'Please paste or enter a client project request before analyzing.';
        errorBox.classList.remove('hidden');
        textarea.focus();
        return;
      }
      if (text.length < 5) {
        errorBox.textContent = 'Client request must be at least 5 characters long.';
        errorBox.classList.remove('hidden');
        textarea.focus();
        return;
      }

      errorBox.classList.add('hidden');
      submitBtn.disabled = true;
      loadingEl.style.display = 'inline-flex';

      try {
        await callbacks.onAnalyze(text);
      } catch (err) {
        errorBox.textContent = err.message || 'Analysis failed. Please try again.';
        errorBox.classList.remove('hidden');
      } finally {
        submitBtn.disabled = false;
        loadingEl.style.display = 'none';
      }
    });
  }

  global.BrieflyAnalyzer = {
    renderAnalyzer,
    EXAMPLES
  };
})(window);
