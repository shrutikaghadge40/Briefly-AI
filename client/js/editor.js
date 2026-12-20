
/* ==========================================================================
   Briefly AI – Project Brief Editor View
   Editable Fields + Manual Edit Protection
   ========================================================================== */

(function (global) {
  'use strict';

  const { escapeHtml, copyText } = global.BrieflyAPI;

  const BRIEF_FIELDS = [
    { key: 'projectTitle', label: 'Project Title', type: 'input', full: true },
    { key: 'overview', label: 'Overview', type: 'textarea', full: true },
    { key: 'objectives', label: 'Objectives', type: 'textarea' },
    { key: 'scope', label: 'Scope', type: 'textarea' },
    { key: 'deliverables', label: 'Deliverables', type: 'textarea' },
    { key: 'features', label: 'Features', type: 'textarea' },
    { key: 'constraints', label: 'Constraints', type: 'textarea' },
    { key: 'timeline', label: 'Timeline & Deadlines', type: 'textarea' },
    { key: 'responsibilities', label: 'Responsibilities', type: 'textarea' },
    { key: 'completionCriteria', label: 'Completion Criteria', type: 'textarea' }
  ];

  function briefToPlainText(brief) {
    return BRIEF_FIELDS.map((field) => {
      const value = String(brief[field.key] || 'To be confirmed').trim();
      return `${field.label.toUpperCase()}\n${value}`;
    }).join('\n\n');
  }

  function renderEditor(container, state, callbacks) {
    const analysis = state.currentAnalysis;

    if (!analysis) {
      container.innerHTML = `
        <div class="card empty-state">
          <h3>No Active Brief to Edit</h3>
          <p>Analyze a client request first to generate a structured project brief.</p>
          <button type="button" class="btn btn-primary" id="btn-editor-analyze">
            Open Request Analyzer
          </button>
        </div>
      `;

      container.querySelector('#btn-editor-analyze')
        .addEventListener('click', () => callbacks.onNavigate('analyzer'));

      return;
    }

    const brief = analysis.brief || {};
    const isSaved = Boolean(state.activeProjectId);

    container.innerHTML = `
      <div class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">Editable Project Brief</h2>
            <p class="card-subtitle">
              Review and edit your project requirements below.
              Your manual changes are protected.
            </p>
          </div>

          <div style="display:flex;flex-wrap:wrap;gap:8px;">
            <button type="button" class="btn btn-secondary btn-sm" id="btn-copy-brief">
              Copy Brief
            </button>

            ${isSaved
        ? `<button type="button" class="btn btn-primary btn-sm" id="btn-update-brief">Save Changes</button>`
        : `<button type="button" class="btn btn-primary btn-sm" id="btn-save-draft">Save Draft</button>`
      }

            ${isSaved
        ? `<button type="button" class="btn btn-danger btn-sm" id="btn-delete-brief">Delete Brief</button>`
        : ''
      }
          </div>
        </div>

        <div class="alert alert-info">
          <strong>Manual edits are protected:</strong>
          Changes made here are retained when new client answers are recorded.
        </div>

        <div class="brief-grid">
          ${BRIEF_FIELDS.map((field) => {
        const value = String(brief[field.key] || 'To be confirmed');

        return `
              <div class="${field.full ? 'brief-full' : ''}">
                <label class="field-label" for="brief-${field.key}">
                  ${escapeHtml(field.label)}
                </label>

                ${field.type === 'input'
            ? `
                      <input
                        type="text"
                        class="input brief-editable-field"
                        id="brief-${field.key}"
                        data-brief-field="${field.key}"
                        value="${escapeHtml(value)}"
                        autocomplete="off"
                      />
                    `
            : `
                      <textarea
                        class="textarea brief-editable-field"
                        id="brief-${field.key}"
                        data-brief-field="${field.key}"
                        rows="5"
                        spellcheck="true"
                      >${escapeHtml(value)}</textarea>
                    `
          }
              </div>
            `;
      }).join('')}
        </div>
      </div>
    `;

    // Collect and preserve manual changes.
    const collectBrief = () => {
      const updated = { ...(analysis.brief || {}) };

      container.querySelectorAll('[data-brief-field]').forEach((element) => {
        const key = element.dataset.briefField;
        updated[key] = element.value;
      });

      analysis.brief = updated;
      analysis.projectTitle = updated.projectTitle || analysis.projectTitle;

      // Track manually edited fields for the client answer loop.
      analysis.manuallyEditedFields = Array.from(
        container.querySelectorAll('[data-brief-field]')
      )
        .filter((element) => element.dataset.manuallyEdited === 'true')
        .map((element) => element.dataset.briefField);

      return updated;
    };

    // Make every field editable and track changes.
    container.querySelectorAll('[data-brief-field]').forEach((element) => {
      element.removeAttribute('readonly');
      element.removeAttribute('disabled');

      element.addEventListener('input', () => {
        element.dataset.manuallyEdited = 'true';
        collectBrief();
      });
    });

    // Copy brief.
    container.querySelector('#btn-copy-brief')
      .addEventListener('click', () => {
        const current = collectBrief();
        copyText(
          briefToPlainText(current),
          'Project brief copied to clipboard!'
        );
      });

    // Save new draft.
    const saveDraftBtn = container.querySelector('#btn-save-draft');

    if (saveDraftBtn) {
      saveDraftBtn.addEventListener('click', () => {
        collectBrief();
        callbacks.onOpenSaveModal();
      });
    }

    // Update existing brief.
    const updateBtn = container.querySelector('#btn-update-brief');

    if (updateBtn) {
      updateBtn.addEventListener('click', async () => {
        const updated = collectBrief();

        updateBtn.disabled = true;
        updateBtn.textContent = 'Saving...';

        try {
          await callbacks.onUpdateBrief(updated);
        } catch (error) {
          console.error('Brief update failed:', error);
        } finally {
          updateBtn.disabled = false;
          updateBtn.textContent = 'Save Changes';
        }
      });
    }

    // Delete brief.
    const deleteBtn = container.querySelector('#btn-delete-brief');

    if (deleteBtn) {
      deleteBtn.addEventListener('click', () => {
        callbacks.onDeleteProject();
      });
    }
  }

  global.BrieflyEditor = {
    renderEditor
  };

})(window);
