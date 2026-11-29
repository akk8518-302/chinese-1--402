/**
 * 第四單元：文義摘要配對引擎
 * 支援滑鼠拖曳配對與平板觸控點選配對
 */
(function (global) {
  function shuffleArray(arr) {
    const copy = [...arr];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  const MatchingEngine = {
    render(container, lesson, callbacks) {
      const data = lesson.unit4_matching;
      if (!data || !Array.isArray(data.pairs) || data.pairs.length === 0) {
        container.innerHTML = `<div class="lego-card"><p>本課尚未設定文義摘要配對資料。</p></div>`;
        return;
      }

      const pairs = data.pairs;
      let shuffledRight = shuffleArray(pairs);
      let selectedLeftId = null;
      let matchedIds = new Set();
      let wrongAttempts = 0;
      let feedbackMsg = '';
      let feedbackType = ''; // 'ok' | 'err'
      let wrongFlashId = null;

      function tryMatch(leftId, rightId, clientX, clientY) {
        if (matchedIds.has(leftId) || matchedIds.has(rightId)) return;

        if (leftId === rightId) {
          matchedIds.add(leftId);
          selectedLeftId = null;
          feedbackType = 'ok';
          const matchedPair = pairs.find((p) => p.id === leftId);
          feedbackMsg = `🎉 配對成功！「${matchedPair.leftLabel}」與摘要完全吻合！`;

          if (callbacks && callbacks.onCelebrate) {
            callbacks.onCelebrate(clientX, clientY);
          }

          if (matchedIds.size === pairs.length) {
            const score = Math.max(60, 100 - wrongAttempts * 5);
            const stars = score >= 90 ? 6 : 4;
            global.ProgressStore.recordMatchingScore(lesson.id, score);
            global.ProgressStore.awardStars(lesson.id, 'u4_matching', stars);
            if (callbacks && callbacks.onProgressChange) callbacks.onProgressChange();
          }
        } else {
          wrongAttempts += 1;
          wrongFlashId = rightId;
          feedbackType = 'err';
          feedbackMsg = '💡 這張摘要和這一段不太符合喔，再仔細讀讀段落重點試試看！';
          setTimeout(() => {
            wrongFlashId = null;
            render();
          }, 600);
        }
        render();
      }

      function render() {
        const allDone = matchedIds.size === pairs.length;
        const score = Math.max(60, 100 - wrongAttempts * 5);

        container.innerHTML = `
          <div class="lego-card">
            <div class="quiz-toolbar">
              <div>
                <h2 style="margin:0;">🧩 第四單元：文義摘要配對</h2>
                <span class="hint-text">${data.instruction || '請將左側段落與右側摘要配對（可拖曳，也可先點左邊再點右邊）'}</span>
              </div>
              <span class="q-level-tag">已配對 ${matchedIds.size} / ${pairs.length}</span>
            </div>

            ${feedbackMsg ? `
              <div class="feedback-box ${feedbackType === 'ok' ? 'feedback-correct' : 'feedback-hint'}" style="margin-top:0; margin-bottom:14px;">
                ${feedbackMsg}
              </div>
            ` : ''}

            <div class="matching-board">
              <div class="match-col" aria-label="段落清單">
                ${pairs.map((p) => {
                  const isMatched = matchedIds.has(p.id);
                  const isSel = selectedLeftId === p.id;
                  return `
                    <button
                      type="button"
                      class="match-card ${isMatched ? 'matched' : ''} ${isSel ? 'selected' : ''}"
                      draggable="${!isMatched}"
                      data-left-id="${p.id}"
                      ${isMatched ? 'disabled' : ''}
                    >
                      <div style="font-weight:900; color:var(--lego-blue-dark);">${p.leftLabel} ${isMatched ? '✅' : ''}</div>
                      <div style="font-size:0.85rem; color:var(--text-sub);">${p.leftSub || ''}</div>
                    </button>
                  `;
                }).join('')}
              </div>

              <div class="match-col" aria-label="摘要清單">
                ${shuffledRight.map((p) => {
                  const isMatched = matchedIds.has(p.id);
                  const isWrong = wrongFlashId === p.id;
                  return `
                    <button
                      type="button"
                      class="match-card ${isMatched ? 'matched' : ''} ${isWrong ? 'wrong-flash' : ''}"
                      data-right-id="${p.id}"
                      ${isMatched ? 'disabled' : ''}
                    >
                      ${p.rightSummary}
                    </button>
                  `;
                }).join('')}
              </div>
            </div>

            ${allDone ? `
              <div class="feedback-box feedback-correct" style="margin-top:20px;">
                <h3 style="margin:0 0 8px;">🎊 全部配對完成！本局成績：${score} 分</h3>
                <p style="margin:0 0 12px;">錯誤次數：${wrongAttempts} 次 · 已獲得「文義配對」學習星星 ⭐</p>
                <div style="display:grid; gap:10px; margin-bottom:14px;">
                  ${pairs.map((p) => `
                    <div class="evidence-box" style="margin-top:0;">
                      <strong>${p.leftLabel}（${p.leftSub}）：</strong>${p.explanation}
                    </div>
                  `).join('')}
                </div>
                <div style="display:flex; gap:12px; flex-wrap:wrap;">
                  <button class="btn-lego btn-soft btn-sm" id="btn-retry-match" type="button">🔄 再玩一次</button>
                  <button class="btn-lego btn-green btn-sm" id="btn-go-unit5" type="button">前往第五單元：綜合闖關 →</button>
                </div>
              </div>
            ` : ''}
          </div>
        `;

        // 點選配對（支援平板與桌機）
        container.querySelectorAll('[data-left-id]').forEach((btn) => {
          btn.addEventListener('click', () => {
            const id = btn.dataset.leftId;
            selectedLeftId = selectedLeftId === id ? null : id;
            render();
          });
          btn.addEventListener('dragstart', (e) => {
            e.dataTransfer.setData('text/plain', btn.dataset.leftId);
            selectedLeftId = btn.dataset.leftId;
          });
        });

        container.querySelectorAll('[data-right-id]').forEach((btn) => {
          btn.addEventListener('click', (e) => {
            const rightId = btn.dataset.rightId;
            if (!selectedLeftId) {
              feedbackType = 'err';
              feedbackMsg = '👆 請先點選左邊的段落卡片，再點選右邊對應的摘要喔！';
              render();
              return;
            }
            tryMatch(selectedLeftId, rightId, e.clientX, e.clientY);
          });

          btn.addEventListener('dragover', (e) => {
            e.preventDefault();
          });

          btn.addEventListener('drop', (e) => {
            e.preventDefault();
            const leftId = e.dataTransfer.getData('text/plain') || selectedLeftId;
            const rightId = btn.dataset.rightId;
            if (leftId) {
              tryMatch(leftId, rightId, e.clientX, e.clientY);
            }
          });
        });

        const retryBtn = container.querySelector('#btn-retry-match');
        if (retryBtn) {
          retryBtn.addEventListener('click', () => {
            shuffledRight = shuffleArray(pairs);
            selectedLeftId = null;
            matchedIds = new Set();
            wrongAttempts = 0;
            feedbackMsg = '';
            render();
          });
        }

        const goU5 = container.querySelector('#btn-go-unit5');
        if (goU5 && callbacks && callbacks.onGoUnit) {
          goU5.addEventListener('click', () => callbacks.onGoUnit(5));
        }
      }

      render();
    }
  };

  global.MatchingEngine = MatchingEngine;
})(window);
