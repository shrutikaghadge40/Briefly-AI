/* ==========================================================================
   Briefly AI – Analysis Results View (Quote Lock + Source Highlighting)
   ========================================================================== */
(function (global) {
  'use strict';

  const { escapeHtml, escapeRegExp } = global.BrieflyAPI;

  let activeFilter = 'All';

  /**
   * Safely highlight verified source quotes inside the original request text.
   * Escapes all HTML before applying <mark> style spans to prevent XSS.
   */
  function buildHighlightedSource(originalText, analysis) {
    const raw = String(originalText || '');
    const spans = [];

    const collect = (items, cls) => {
      for (const item of items || []) {
        if (item.sourceType !== 'Original Request' || !item.sourceQuote || !item.quoteVerified) continue;
        const quote = item.sourceQuote.trim();
        if (quote.length < 3) continue;
        const regex = new RegExp(escapeRegExp(quote), 'i');
        const match = raw.match(regex);
        if (match && match.index !== undefined) {
          spans.push({
            start: match.index,
            end: match.index + match[0].length,
            cls
          });
        }
      }
    };

    collect(analysis.excludedRequirements, 'hl-excluded');
    collect(analysis.unclearRequirements, 'hl-unclear');
    collect(analysis.confirmedRequirements, 'hl-confirmed');

    if (spans.length === 0) {
      return escapeHtml(raw);
    }

    // Sort by start, prefer excluded/unclear priority if overlapping
    const priority = { 'hl-excluded': 0, 'hl-unclear': 1, 'hl-confirmed': 2 };
    spans.sort((a, b) => a.start - b.start || priority[a.cls] - priority[b.cls]);

    const merged = [];
    for (const s of spans) {
      const last = merged[merged.length - 1];
      if (!last || s.start >= last.end) {
        merged.push({ ...s });
      }
    }

    let html = '';
    let cursor = 0;
    for (const s of merged) {
      html += escapeHtml(raw.slice(cursor, s.start));
      html += `<span class="${s.cls}">${escapeHtml(raw.slice(s.start, s.end))}</span>`;
      cursor = s.end;
    }
    html += escapeHtml(raw.slice(cursor));
    return html;
  }

  function renderRequirementCard(item) {
    const cls = String(item.classification || 'Unclear').toLowerCase();
    const lockBadge = item.quoteVerified
      ? '<span class="badge badge-confirmed">Quote Lock Verified</span>'
      : item.classification === 'Missing'
        ? '<span class="badge badge-missing">Not Provided</span>'
        : '<span class="badge badge-unclear">Needs Verification</span>';

    const sourceBadge =
      item.sourceType === 'Client Answer'
        ? '<span class="badge badge-violet">Source: Client Answer</span>'
        : `<span class="badge badge-indigo">Source: ${escapeHtml(item.sourceType || 'Original Request')}</span>`;

    return `
      <div class="req-card ${escapeHtml(cls)}">
        <div class="req-top">
          <span class="req-topic">${escapeHtml(item.topic)}</span>
          <div style="display:flex; flex-wrap:wrap; gap:6px;">
            <span class="badge badge-${escapeHtml(cls)}">${escapeHtml(item.classification)}</span>
            ${lockBadge}
          </div>
        </div>
        <p class="req-info">${escapeHtml(item.extractedInfo)}</p>
        ${
          item.sourceQuote
            ? `<div class="req-quote">"${escapeHtml(item.sourceQuote)}"</div>`
            : ''
        }
        <div class="req-meta">
          ${sourceBadge}
          <span>${escapeHtml(item.reason || item.verificationNote || '')}</span>
        </div>
      </div>
    `;
  }

  function renderResults(container, state, callbacks) {
    const analysis = state.currentAnalysis;

    if (!analysis) {
      container.innerHTML = `
        <div class="card empty-state">
          <h3>No Analysis Yet</h3>
          <p>Paste a client project request in the Request Analyzer to see Confirmed, Unclear, Missing, and Excluded requirements.</p>
          <button type="button" class="btn btn-primary" id="btn-go-analyze">Open Request Analyzer</button>
        </div>
      `;
      container.querySelector('#btn-go-analyze').addEventListener('click', () => {
        callbacks.onNavigate('analyzer');
      });
      return;
    }

    const confirmed = analysis.confirmedRequirements || [];
    const unclear = analysis.unclearRequirements || [];
    const missing = analysis.missingRequirements || [];
    const excluded = analysis.excludedRequirements || [];
    const contradictions = analysis.contradictions || [];

    const allItems = [...confirmed, ...unclear, ...missing, ...excluded];
    const filteredItems =
      activeFilter === 'All'
        ? allItems
        : allItems.filter((i) => i.classification === activeFilter);

    const aiReview = state.aiReviewResult;

    container.innerHTML = `
      <div class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">Analysis Results &amp; Quote Lock</h2>
            <p class="card-subtitle">
              ${state.activeProjectId ? 'Saved project brief (v' + escapeHtml(analysis.analysisVersion || 1) + ') • Original request stays immutable.' : 'Unsaved draft analysis — save to MongoDB to enable the persistent Client Answer Loop.'}
            </p>
          </div>
          <div style="display:flex; flex-wrap:wrap; gap:8px;">
          <button type="button" class="btn btn-secondary btn-sm" id="btn-export-pdf">
  Export PDF
</button>
            <button type="button" class="btn btn-violet btn-sm" id="btn-run-ai-review">
              Run Gemini AI Second Reader
            </button>
            <button type="button" class="btn btn-primary btn-sm" id="btn-save-from-results">

              ${state.activeProjectId ? 'Open Brief Editor' : 'Save Project'}
            </button>
          </div>

        </div>

        </div>

        ${
          state.activeProjectId
            ? `
          <div class="card" style="margin-top:20px;">
            <h3>AI Project Assistant</h3>
            <textarea
  id="project-assistant-question"
  class="form-control"
  rows="5"
  maxlength="500"
  placeholder="Ask anything about your project..."
  style="width:100%; min-height:130px; box-sizing:border-box; resize:vertical; display:block; margin-bottom:12px; padding:14px;"
></textarea>
            <button
            style="display:block;"
              type="button"
              class="btn btn-violet btn-sm"
              id="btn-project-assistant"
            >
              Ask AI Project Assistant
            </button>
            <div id="project-assistant-output"></div>
          </div>
          `
            : ''
        }

        ${
          contradictions.length > 0
            ? `
          <div class="alert alert-danger">
            <div>
              <strong>${contradictions.length} Contradiction Warning${contradictions.length > 1 ? 's' : ''} Detected:</strong>
              <ul style="margin:6px 0 0; padding-left:18px;">
                ${contradictions.map((c) => `<li><strong>${escapeHtml(c.topic)}:</strong> ${escapeHtml(c.message)}</li>`).join('')}
              </ul>
            </div>
          </div>`
            : ''
        }

        <div style="margin-bottom:10px; display:flex; flex-wrap:wrap; justify-content:space-between; align-items:center; gap:8px;">
          <strong style="font-size:0.9rem;">Original Client Request (Highlighted)</strong>
          <div style="display:flex; flex-wrap:wrap; gap:10px; font-size:0.78rem; color:var(--text-secondary);">
            <span><span class="hl-confirmed">Confirmed</span></span>
            <span><span class="hl-unclear">Unclear</span></span>
            <span><span class="hl-excluded">Excluded</span></span>
          </div>
        </div>
        <div class="source-box">${buildHighlightedSource(analysis.originalRequest, analysis)}</div>
      </div>

      <div class="card">
        <div class="filter-bar" role="tablist" aria-label="Filter requirements">
          <button type="button" class="filter-pill ${activeFilter === 'All' ? 'active' : ''}" data-filter="All">All (${allItems.length})</button>
          <button type="button" class="filter-pill ${activeFilter === 'Confirmed' ? 'active' : ''}" data-filter="Confirmed">Confirmed (${confirmed.length})</button>
          <button type="button" class="filter-pill ${activeFilter === 'Unclear' ? 'active' : ''}" data-filter="Unclear">Unclear (${unclear.length})</button>
          <button type="button" class="filter-pill ${activeFilter === 'Missing' ? 'active' : ''}" data-filter="Missing">Missing (${missing.length})</button>
          <button type="button" class="filter-pill ${activeFilter === 'Excluded' ? 'active' : ''}" data-filter="Excluded">Excluded (${excluded.length})</button>
        </div>

        <div class="req-list">
          ${
            filteredItems.length > 0
              ? filteredItems.map(renderRequirementCard).join('')
              : '<p class="field-hint">No requirements match this filter.</p>'
          }
        </div>
      </div>

      ${
        aiReview
          ? `
        <div class="card">
          <div class="card-header">
            <div>
              <h3 class="card-title">Gemini AI Second Reader Results</h3>
              <p class="card-subtitle">${escapeHtml(aiReview.message || '')}</p>
            </div>
            <span class="badge ${aiReview.usedFallback ? 'badge-unclear' : 'badge-violet'}">
              ${aiReview.usedFallback ? 'Rule-Based Fallback Active' : 'Model: ' + escapeHtml(aiReview.model || 'Gemini')}
            </span>
          </div>
          ${
            (aiReview.verifiedSuggestions || []).length > 0
              ? `
            <h4 style="margin:0 0 8px; font-size:0.9rem;">Quote-Verified / Missing Suggestions (For Human Review)</h4>
            <div class="req-list" style="margin-bottom:14px;">
              ${aiReview.verifiedSuggestions
                .map(
                  (s) => `
                <div class="req-card unclear">
                  <div class="req-top">
                    <span class="req-topic">${escapeHtml(s.topic)}</span>
                    <span class="badge badge-violet">Gemini AI • Human Review</span>
                  </div>
                  <p class="req-info">${escapeHtml(s.extractedInfo)}</p>
                  ${s.sourceQuote ? `<div class="req-quote">"${escapeHtml(s.sourceQuote)}"</div>` : ''}
                  <div class="req-meta">${escapeHtml(s.reason || '')}</div>
                </div>`
                )
                .join('')}
            </div>`
              : ''
          }
          ${
            (aiReview.rejectedSuggestions || []).length > 0
              ? `
            <div class="alert alert-warning" style="margin-bottom:0;">
              <div>
                <strong>${aiReview.rejectedSuggestions.length} AI suggestion(s) rejected by Quote Lock</strong>
                <div style="font-size:0.84rem; margin-top:4px;">These suggestions did not match an exact verbatim quote in your source text and were prevented from becoming Confirmed requirements.</div>
              </div>
            </div>`
              : ''
          }
        </div>`
          : ''
      }
    `;

    container.querySelectorAll('[data-filter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeFilter = btn.getAttribute('data-filter');
        renderResults(container, state, callbacks);
      });
    });

    container.querySelector('#btn-save-from-results').addEventListener('click', () => {
      if (state.activeProjectId) {
        callbacks.onNavigate('editor');
      } else {
        callbacks.onOpenSaveModal();
      }
    });
const exportBtn = container.querySelector('#btn-export-pdf');

if (exportBtn) {
  exportBtn.addEventListener('click', () => {
    window.print();
  });
}

    const aiBtn = container.querySelector('#btn-run-ai-review');

    aiBtn.addEventListener('click', async () => {
      aiBtn.disabled = true;
      aiBtn.innerHTML = '<span class="spinner"></span> Reviewing...';
      try {
        await callbacks.onRunAiReview();
      } finally {
        aiBtn.disabled = false;
        aiBtn.textContent = 'Run Gemini AI Second Reader';
      }
    });

    const assistantBtn = container.querySelector('#btn-project-assistant');

    if (assistantBtn) {
      assistantBtn.addEventListener('click', async () => {
        const questionInput = container.querySelector('#project-assistant-question');
        const output = container.querySelector('#project-assistant-output');

        assistantBtn.disabled = true;
        assistantBtn.textContent = 'Thinking...';

        try {
          const question = questionInput?.value?.trim() || '';
          await callbacks.onProjectAssistant(question);
        } catch (error) {
          if (output) {
            output.textContent = error.message || 'Assistant is unavailable.';
          }
        } finally {
          assistantBtn.disabled = false;
          assistantBtn.textContent = 'Ask AI Project Assistant';
        }
      });
    }
  }

  global.BrieflyResults = {
    renderResults
  };
})(window);
