/* ==========================================================================
   Briefly AI – Client Questions & Persistent Client Answer Loop
   ========================================================================== */
(function (global) {
  'use strict';

  const { escapeHtml, copyText, showToast } = global.BrieflyAPI;

  function renderQuestions(container, state, callbacks) {
    const analysis = state.currentAnalysis;

    if (!analysis) {
      container.innerHTML = `
        <div class="card empty-state">
          <h3>No Clarification Questions Yet</h3>
          <p>Analyze a client request to automatically generate prioritized High, Medium, and Low clarification questions.</p>
          <button type="button" class="btn btn-primary" id="btn-q-analyze">Open Request Analyzer</button>
        </div>
      `;
      container.querySelector('#btn-q-analyze').addEventListener('click', () => {
        callbacks.onNavigate('analyzer');
      });
      return;
    }

    const questions = analysis.questions || [];
    const answers = state.activeAnswers || [];
    const answerByQuestionId = new Map();
    for (const a of answers) {
      answerByQuestionId.set(String(a.questionId), a);
    }

    const isSaved = Boolean(state.activeProjectId);

    const groups = [
      { key: 'High', title: 'High Priority', desc: 'Scope, essential features, contradictions, and deadline.' },
      { key: 'Medium', title: 'Medium Priority', desc: 'Budget, responsibilities, constraints, and completion criteria.' },
      { key: 'Low', title: 'Low Priority', desc: 'Design preferences and optional improvements.' }
    ];

    container.innerHTML = `
      <div class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">Client Questions &amp; Answer Loop</h2>
            <p class="card-subtitle">Copy prioritized questions for your client, then log their replies below. Answers are saved separately with source label "Client Answer" — the original request is never overwritten.</p>
          </div>
          <div style="display:flex; flex-wrap:wrap; gap:8px;">
            <button type="button" class="btn btn-secondary btn-sm" id="btn-copy-all-q">Copy All Questions</button>
            ${
              isSaved
                ? '<button type="button" class="btn btn-primary btn-sm" id="btn-save-questions">Save Questions</button>'
                : '<button type="button" class="btn btn-primary btn-sm" id="btn-save-project-for-loop">Save Project to Enable Loop</button>'
            }
          </div>
        </div>

        ${
          !isSaved
            ? `
          <div class="alert alert-warning">
            <span>
              <strong>Save this project first</strong> to persist Client Answers in MongoDB and automatically recalculate requirements and readiness.
            </span>
          </div>`
            : ''
        }

        <div style="display:flex; flex-wrap:wrap; gap:10px; margin-bottom:20px; align-items:flex-end;">
          <div style="flex:1; min-width:240px;">
            <label class="field-label" for="custom-q-input">Add Custom Question</label>
            <input class="input" id="custom-q-input" placeholder="e.g., Will you provide hosting credentials before launch?" maxlength="1000" />
          </div>
          <div style="width:140px;">
            <label class="field-label" for="custom-q-priority">Priority</label>
            <select class="select" id="custom-q-priority">
              <option value="High">High</option>
              <option value="Medium" selected>Medium</option>
              <option value="Low">Low</option>
            </select>
          </div>
          <button type="button" class="btn btn-secondary" id="btn-add-custom-q">Add Question</button>
        </div>

        ${groups
          .map((g) => {
            const list = questions.filter((q) => (q.priority || 'Medium') === g.key);
            if (list.length === 0) return '';
            return `
              <div style="margin-bottom:22px;">
                <div style="display:flex; align-items:center; gap:8px; margin-bottom:10px;">
                  <span class="badge badge-${g.key.toLowerCase()}">${escapeHtml(g.title)} (${list.length})</span>
                  <span class="field-hint" style="margin:0;">${escapeHtml(g.desc)}</span>
                </div>
                ${list
                  .map((q) => {
                    const ans = answerByQuestionId.get(String(q.id));
                    return `
                      <div class="question-card" data-q-id="${escapeHtml(q.id)}">
                        <div class="question-head">
                          <span class="req-topic">${escapeHtml(q.topic || 'General')} ${q.isCustom ? '• Custom' : ''}</span>
                          <div style="display:flex; flex-wrap:wrap; gap:6px;">
                            <button type="button" class="btn btn-ghost btn-sm" data-copy-q="${escapeHtml(q.id)}">Copy</button>
                            <button type="button" class="btn btn-ghost btn-sm" data-edit-q="${escapeHtml(q.id)}">Edit</button>
                          </div>
                        </div>
                        <p class="question-text">${escapeHtml(q.question)}</p>

                        <div class="answer-loop-box">
                          ${
                            ans
                              ? `
                            <div class="answer-saved-quote">
                              <strong>Client Answer (Verified Source):</strong> "${escapeHtml(ans.answerText)}"
                            </div>`
                              : ''
                          }
                          <label class="field-label" style="font-size:0.8rem;">${ans ? 'Update Client Answer' : 'Record Client Answer'}</label>
                          <div style="display:flex; flex-wrap:wrap; gap:8px; align-items:center;">
                            <input
                              type="text"
                              class="input"
                              style="flex:1; min-width:220px;"
                              data-answer-input="${escapeHtml(q.id)}"
                              value="${escapeHtml(ans ? ans.answerText : '')}"
                              placeholder="e.g., Budget is Rs 15,000. Deadline is 30 May 2027."
                              ${!isSaved ? 'disabled' : ''}
                            />
                            <button
                              type="button"
                              class="btn btn-primary btn-sm"
                              data-submit-answer="${escapeHtml(q.id)}"
                              data-answer-id="${escapeHtml(ans ? ans._id : '')}"
                              ${!isSaved ? 'disabled' : ''}
                            >${ans ? 'Update Answer' : 'Submit Answer'}</button>
                            ${
                              ans && isSaved
                                ? `<button type="button" class="btn btn-danger btn-sm" data-delete-answer="${escapeHtml(ans._id)}">Delete</button>`
                                : ''
                            }
                          </div>
                        </div>
                      </div>
                    `;
                  })
                  .join('')}
              </div>
            `;
          })
          .join('')}
      </div>
    `;

    // Copy all questions
    container.querySelector('#btn-copy-all-q').addEventListener('click', () => {
      if (questions.length === 0) {
        showToast('No questions to copy.', 'info');
        return;
      }
      const text = groups
        .map((g) => {
          const list = questions.filter((q) => (q.priority || 'Medium') === g.key);
          if (list.length === 0) return '';
          return `${g.title.toUpperCase()}\n` + list.map((q, i) => `${i + 1}. ${q.question}`).join('\n');
        })
        .filter(Boolean)
        .join('\n\n');
      copyText(text, 'All client questions copied!');
    });

    // Save project button (if unsaved)
    const saveForLoop = container.querySelector('#btn-save-project-for-loop');
    if (saveForLoop) {
      saveForLoop.addEventListener('click', () => callbacks.onOpenSaveModal());
    }

    // Save questions button (if saved)
    const saveQBtn = container.querySelector('#btn-save-questions');
    if (saveQBtn) {
      saveQBtn.addEventListener('click', async () => {
        saveQBtn.disabled = true;
        saveQBtn.textContent = 'Saving...';
        try {
          await callbacks.onSaveQuestions(analysis.questions);
        } finally {
          saveQBtn.disabled = false;
          saveQBtn.textContent = 'Save Questions';
        }
      });
    }

    // Add custom question
    container.querySelector('#btn-add-custom-q').addEventListener('click', () => {
      const input = container.querySelector('#custom-q-input');
      const priority = container.querySelector('#custom-q-priority').value;
      const text = input.value.trim();
      if (!text) {
        showToast('Enter a question first.', 'warning');
        return;
      }
      analysis.questions.push({
        id: `q_custom_${Date.now().toString(36)}`,
        topic: 'Custom',
        question: text,
        priority,
        isCustom: true,
        answered: false
      });
      input.value = '';
      showToast('Custom question added.', 'success');
      renderQuestions(container, state, callbacks);
      if (callbacks.onCountsChanged) callbacks.onCountsChanged();
    });

    // Copy single question
    container.querySelectorAll('[data-copy-q]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const qId = btn.getAttribute('data-copy-q');
        const q = questions.find((item) => String(item.id) === qId);
        if (q) copyText(q.question, 'Question copied!');
      });
    });

    // Edit question
    container.querySelectorAll('[data-edit-q]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const qId = btn.getAttribute('data-edit-q');
        const q = questions.find((item) => String(item.id) === qId);
        if (!q) return;
        const updated = window.prompt('Edit clarification question:', q.question);
        if (updated !== null && updated.trim()) {
          q.question = updated.trim();
          showToast('Question updated.', 'success');
          renderQuestions(container, state, callbacks);
        }
      });
    });

    // Submit / update Client Answer
    container.querySelectorAll('[data-submit-answer]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const qId = btn.getAttribute('data-submit-answer');
        const existingAnswerId = btn.getAttribute('data-answer-id');
        const input = container.querySelector(`[data-answer-input="${CSS.escape(qId)}"]`);
        const answerText = input ? input.value.trim() : '';
        if (!answerText) {
          showToast('Please enter the client answer before submitting.', 'warning');
          return;
        }
        btn.disabled = true;
        btn.textContent = 'Saving...';
        try {
          if (existingAnswerId) {
            await callbacks.onUpdateAnswer(existingAnswerId, answerText);
          } else {
            await callbacks.onAddAnswer(qId, answerText);
          }
        } finally {
          btn.disabled = false;
        }
      });
    });

    // Delete Client Answer
    container.querySelectorAll('[data-delete-answer]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const ansId = btn.getAttribute('data-delete-answer');
        if (!window.confirm('Delete this client answer and recalculate requirements?')) return;
        btn.disabled = true;
        try {
          await callbacks.onDeleteAnswer(ansId);
        } finally {
          btn.disabled = false;
        }
      });
    });
  }

  global.BrieflyQuestions = {
    renderQuestions
  };
})(window);
