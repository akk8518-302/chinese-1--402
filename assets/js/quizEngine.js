/**
 * 測驗與綜合闖關引擎
 * 支援：
 * 1. 第三單元：深層文意挑戰（16題四層次，兩次作答機會 + 第一層提示 + 迷思解析 + 課文依據）
 * 2. 第五單元：綜合闖關（選擇題、是非題、段落排序題 + 積分 + 勳章）
 */
(function (global) {
  const LETTERS = ['A', 'B', 'C', 'D'];

  const QuizEngine = {
    renderDeepQuiz(container, lesson, callbacks) {
      const questions = lesson.unit3_deepQuiz || [];
      let activeLevel = 'ALL';
      let currentIndex = 0;

      // 追蹤本次作答暫存狀態：{ qId: { attempts: 0, finished: false, isCorrect: false, selected: null } }
      const sessionState = {};

      function getFilteredQuestions() {
        if (activeLevel === 'ALL') return questions;
        return questions.filter((q) => q.level === activeLevel);
      }

      function render() {
        const list = getFilteredQuestions();
        if (currentIndex >= list.length) currentIndex = 0;
        const q = list[currentIndex];
        const rec = global.ProgressStore.getLessonRecord(lesson.id);
        const answeredCount = Object.keys(rec.quizAnswers || {}).length;

        if (!q) {
          container.innerHTML = `<div class="lego-card"><p>此層級目前沒有題目。</p></div>`;
          return;
        }

        const st = sessionState[q.id] || { attempts: 0, finished: false, isCorrect: false, selected: null };
        const prevSaved = rec.quizAnswers[q.id];

        container.innerHTML = `
          <div class="lego-card">
            <div class="quiz-toolbar">
              <div>
                <h2 style="margin:0;">🎯 第三單元：深層文意挑戰</h2>
                <span class="hint-text">已完成 ${answeredCount} / ${questions.length} 題（每題有 2 次作答機會，答錯會先給你線索提示喔！）</span>
              </div>
              <div class="level-pills" role="tablist" aria-label="題目難度篩選">
                <button class="level-pill ${activeLevel === 'ALL' ? 'active' : ''}" data-lv="ALL">全部 (${questions.length})</button>
                <button class="level-pill ${activeLevel === 'A' ? 'active' : ''}" data-lv="A">A. 基礎理解</button>
                <button class="level-pill ${activeLevel === 'B' ? 'active' : ''}" data-lv="B">B. 意義段理解</button>
                <button class="level-pill ${activeLevel === 'C' ? 'active' : ''}" data-lv="C">C. 深層推論</button>
                <button class="level-pill ${activeLevel === 'D' ? 'active' : ''}" data-lv="D">D. 全文統整</button>
              </div>
            </div>

            <div class="progress-track" style="margin-bottom:18px;">
              <div class="progress-fill" style="width:${Math.round((answeredCount / Math.max(questions.length, 1)) * 100)}%"></div>
            </div>

            <div class="question-card">
              <div class="question-meta">
                <span class="q-level-tag">${q.level} 層級 · ${q.levelName}</span>
                <span class="hint-text">第 ${currentIndex + 1} / ${list.length} 題 · ${q.paragraphRef}（${q.meaningSegmentRef}）</span>
              </div>
              ${prevSaved && !st.finished ? `<div class="hint-text" style="margin-bottom:8px;">📌 你先前曾挑戰過這題（${prevSaved.isCorrect ? '已答對 ✅' : '可再練習 💪'}）</div>` : ''}
              <p class="question-text">${q.question}</p>

              <div class="options-list" id="quiz-options">
                ${q.options.map((opt, idx) => {
                  let cls = 'option-btn';
                  if (st.finished) {
                    if (idx === q.answer) cls += ' correct';
                    else if (idx === st.selected && !st.isCorrect) cls += ' wrong';
                  } else if (st.attempts === 1 && idx === st.selected) {
                    cls += ' wrong';
                  }
                  const disabled = st.finished || (st.attempts === 1 && idx === st.selected) ? 'disabled' : '';
                  return `
                    <button class="${cls}" type="button" data-idx="${idx}" ${disabled}>
                      <span class="option-letter">${LETTERS[idx]}</span>
                      <span>${opt}</span>
                    </button>
                  `;
                }).join('')}
              </div>

              <div id="quiz-feedback"></div>
            </div>

            <div style="display:flex; justify-content:space-between; gap:12px; flex-wrap:wrap;">
              <button class="btn-lego btn-soft btn-sm" id="btn-prev-q" type="button" ${currentIndex === 0 ? 'disabled' : ''}>← 上一題</button>
              <div style="display:flex; gap:10px;">
                ${currentIndex < list.length - 1
                  ? `<button class="btn-lego btn-blue btn-sm" id="btn-next-q" type="button">下一題 →</button>`
                  : `<button class="btn-lego btn-green btn-sm" id="btn-finish-u3" type="button">完成本單元，前往文義配對 →</button>`}
              </div>
            </div>
          </div>
        `;

        // 顯示回饋區
        const fbEl = container.querySelector('#quiz-feedback');
        if (st.attempts === 1 && !st.finished) {
          fbEl.innerHTML = `
            <div class="feedback-box feedback-hint">
              <strong>💡 樂樂小提示（還有 1 次機會！）：</strong>
              <p style="margin:6px 0 0;">${q.hint || '再回想一下課文內容，找找看關鍵線索喔！'}</p>
            </div>
          `;
        } else if (st.finished) {
          const isOk = st.isCorrect;
          fbEl.innerHTML = `
            <div class="feedback-box ${isOk ? 'feedback-correct' : 'feedback-wrong-final'}">
              <strong>${isOk ? '🎉 太棒了，答對囉！獲得 2 顆學習星星 ⭐' : '🌱 沒關係，一起來看解析！正確答案是 (' + LETTERS[q.answer] + ')'}</strong>
              <p style="margin:8px 0;"><strong>詳細解析：</strong>${q.explanation}</p>
              <div class="evidence-box">
                <strong>📖 課文依據（${q.paragraphRef} · ${q.meaningSegmentRef}）：</strong>
                <div>「${q.textEvidence}」</div>
              </div>
              ${Array.isArray(q.distractorAnalysis) ? `
                <details style="margin-top:10px;">
                  <summary style="cursor:pointer; font-weight:700;">🔍 查看各選項迷思說明</summary>
                  <ul class="distractor-list">
                    ${q.distractorAnalysis.map((d, i) => `<li><strong>${LETTERS[i]}：</strong>${d}</li>`).join('')}
                  </ul>
                </details>
              ` : ''}
            </div>
          `;
        }

        // 綁定篩選
        container.querySelectorAll('.level-pill').forEach((btn) => {
          btn.addEventListener('click', () => {
            activeLevel = btn.dataset.lv;
            currentIndex = 0;
            render();
          });
        });

        // 綁定選項
        container.querySelectorAll('.option-btn').forEach((btn) => {
          btn.addEventListener('click', (e) => {
            const idx = Number(btn.dataset.idx);
            const cur = sessionState[q.id] || { attempts: 0, finished: false, isCorrect: false, selected: null };
            if (cur.finished) return;

            cur.attempts += 1;
            cur.selected = idx;

            if (idx === q.answer) {
              cur.finished = true;
              cur.isCorrect = true;
              sessionState[q.id] = cur;

              global.ProgressStore.awardStars(lesson.id, `u3_${q.id}`, 2);
              global.ProgressStore.recordQuizAnswer(lesson.id, lesson.title, q, idx, true, cur.attempts);

              if (callbacks && callbacks.onCelebrate) {
                callbacks.onCelebrate(e.clientX, e.clientY);
              }
            } else {
              if (cur.attempts >= 2) {
                cur.finished = true;
                cur.isCorrect = false;
                global.ProgressStore.recordQuizAnswer(lesson.id, lesson.title, q, idx, false, cur.attempts);
              }
              sessionState[q.id] = cur;
            }

            // 檢查是否全部 16 題皆已作答完成
            const updatedRec = global.ProgressStore.getLessonRecord(lesson.id);
            if (Object.keys(updatedRec.quizAnswers || {}).length >= questions.length) {
              global.ProgressStore.markUnitComplete(lesson.id, 'unit3');
            }

            if (callbacks && callbacks.onProgressChange) {
              callbacks.onProgressChange();
            }
            render();
          });
        });

        // 導覽按鈕
        const prevBtn = container.querySelector('#btn-prev-q');
        if (prevBtn) {
          prevBtn.addEventListener('click', () => {
            if (currentIndex > 0) {
              currentIndex -= 1;
              render();
            }
          });
        }
        const nextBtn = container.querySelector('#btn-next-q');
        if (nextBtn) {
          nextBtn.addEventListener('click', () => {
            if (currentIndex < list.length - 1) {
              currentIndex += 1;
              render();
            }
          });
        }
        const finishBtn = container.querySelector('#btn-finish-u3');
        if (finishBtn && callbacks && callbacks.onGoUnit) {
          finishBtn.addEventListener('click', () => {
            global.ProgressStore.markUnitComplete(lesson.id, 'unit3');
            if (callbacks.onProgressChange) callbacks.onProgressChange();
            callbacks.onGoUnit(4);
          });
        }
      }

      render();
    },

    renderChallenge(container, lesson, callbacks) {
      const challenge = lesson.unit5_challenge;
      if (!challenge || !Array.isArray(challenge.stages)) {
        container.innerHTML = `<div class="lego-card"><p>本課尚未設定綜合闖關資料。</p></div>`;
        return;
      }

      const stages = challenge.stages;
      let stageIdx = 0;
      const stageState = {}; // { stageId: { attempts, finished, isCorrect, selected, orderIds } }

      function getOrderIds(stObj, stage) {
        if (stObj.orderIds) return stObj.orderIds;
        return stage.items.map((it) => it.id);
      }

      function render() {
        const stage = stages[stageIdx];
        const st = stageState[stage.id] || { attempts: 0, finished: false, isCorrect: false, selected: null };
        const finishedCount = stages.filter((s) => stageState[s.id] && stageState[s.id].finished).length;
        const allDone = finishedCount === stages.length;

        let bodyHtml = '';
        if (stage.type === 'ordering') {
          const orderIds = getOrderIds(st, stage);
          const itemMap = Object.fromEntries(stage.items.map((it) => [it.id, it.text]));
          bodyHtml = `
            <div class="ordering-list" id="ordering-list">
              ${orderIds.map((id, i) => `
                <div class="order-item">
                  <span><strong>${i + 1}.</strong> ${itemMap[id]}</span>
                  <div class="order-controls">
                    <button class="btn-lego btn-soft btn-xs btn-move-up" data-pos="${i}" type="button" ${i === 0 || st.finished ? 'disabled' : ''}>▲ 上移</button>
                    <button class="btn-lego btn-soft btn-xs btn-move-down" data-pos="${i}" type="button" ${i === orderIds.length - 1 || st.finished ? 'disabled' : ''}>▼ 下移</button>
                  </div>
                </div>
              `).join('')}
            </div>
            ${!st.finished ? `<button class="btn-lego btn-purple" id="btn-submit-order" type="button">送出排序答案</button>` : ''}
          `;
        } else {
          bodyHtml = `
            <div class="options-list">
              ${stage.options.map((opt, idx) => {
                let cls = 'option-btn';
                if (st.finished) {
                  if (idx === stage.answer) cls += ' correct';
                  else if (idx === st.selected && !st.isCorrect) cls += ' wrong';
                } else if (st.attempts === 1 && idx === st.selected) {
                  cls += ' wrong';
                }
                const disabled = st.finished || (st.attempts === 1 && idx === st.selected) ? 'disabled' : '';
                return `
                  <button class="${cls}" type="button" data-idx="${idx}" ${disabled}>
                    <span class="option-letter">${LETTERS[idx] || idx + 1}</span>
                    <span>${opt}</span>
                  </button>
                `;
              }).join('')}
            </div>
          `;
        }

        let feedbackHtml = '';
        if (st.attempts === 1 && !st.finished) {
          feedbackHtml = `
            <div class="feedback-box feedback-hint">
              <strong>💡 奇奇給你一個線索（還有 1 次機會！）：</strong>
              <p style="margin:6px 0 0;">${stage.hint}</p>
            </div>
          `;
        } else if (st.finished) {
          feedbackHtml = `
            <div class="feedback-box ${st.isCorrect ? 'feedback-correct' : 'feedback-wrong-final'}">
              <strong>${st.isCorrect ? '🏆 闖關成功！獲得 3 顆星星 ⭐' : '💪 加油！看看正確解答吧：'}</strong>
              <p style="margin:8px 0 0;">${stage.explanation}</p>
            </div>
          `;
        }

        container.innerHTML = `
          <div class="lego-card">
            <div class="quiz-toolbar">
              <div>
                <h2 style="margin:0;">🎮 第五單元：${challenge.title}</h2>
                <span class="hint-text">完成所有關卡即可獲得「${challenge.badgeIcon} ${challenge.badgeName}」！</span>
              </div>
              <span class="q-level-tag">關卡 ${stageIdx + 1} / ${stages.length}</span>
            </div>

            <div class="progress-track" style="margin-bottom:18px;">
              <div class="progress-fill" style="width:${Math.round((finishedCount / stages.length) * 100)}%"></div>
            </div>

            <div class="question-card">
              <p class="question-text">${stage.question}</p>
              ${bodyHtml}
              ${feedbackHtml}
            </div>

            ${allDone ? `
              <div class="feedback-box feedback-correct" style="text-align:center; margin-bottom:16px;">
                <h3 style="margin:0 0 6px;">🎊 恭喜通過所有關卡！</h3>
                <p style="margin:0 0 12px;">你已獲得專屬勳章：<strong>${challenge.badgeIcon} ${challenge.badgeName}</strong>！</p>
                <button class="btn-lego btn-green" id="btn-go-unit6" type="button">查看本課學習成果 →</button>
              </div>
            ` : ''}

            <div style="display:flex; justify-content:space-between; gap:12px;">
              <button class="btn-lego btn-soft btn-sm" id="btn-c-prev" type="button" ${stageIdx === 0 ? 'disabled' : ''}>← 上一關</button>
              <button class="btn-lego btn-blue btn-sm" id="btn-c-next" type="button" ${stageIdx === stages.length - 1 ? 'disabled' : ''}>下一關 →</button>
            </div>
          </div>
        `;

        // 綁定選擇題/是非題
        container.querySelectorAll('.option-btn').forEach((btn) => {
          btn.addEventListener('click', (e) => {
            const idx = Number(btn.dataset.idx);
            const cur = stageState[stage.id] || { attempts: 0, finished: false, isCorrect: false, selected: null };
            if (cur.finished) return;
            cur.attempts += 1;
            cur.selected = idx;

            if (idx === stage.answer) {
              cur.finished = true;
              cur.isCorrect = true;
              handleStageFinish(true, cur.attempts, e.clientX, e.clientY);
            } else if (cur.attempts >= 2) {
              cur.finished = true;
              cur.isCorrect = false;
              handleStageFinish(false, cur.attempts);
            }
            stageState[stage.id] = cur;
            render();
          });
        });

        // 綁定排序題移動
        container.querySelectorAll('.btn-move-up').forEach((btn) => {
          btn.addEventListener('click', () => {
            const pos = Number(btn.dataset.pos);
            const cur = stageState[stage.id] || { attempts: 0, finished: false, isCorrect: false, orderIds: getOrderIds({}, stage) };
            const arr = [...getOrderIds(cur, stage)];
            if (pos > 0) {
              [arr[pos - 1], arr[pos]] = [arr[pos], arr[pos - 1]];
              cur.orderIds = arr;
              stageState[stage.id] = cur;
              render();
            }
          });
        });
        container.querySelectorAll('.btn-move-down').forEach((btn) => {
          btn.addEventListener('click', () => {
            const pos = Number(btn.dataset.pos);
            const cur = stageState[stage.id] || { attempts: 0, finished: false, isCorrect: false, orderIds: getOrderIds({}, stage) };
            const arr = [...getOrderIds(cur, stage)];
            if (pos < arr.length - 1) {
              [arr[pos], arr[pos + 1]] = [arr[pos + 1], arr[pos]];
              cur.orderIds = arr;
              stageState[stage.id] = cur;
              render();
            }
          });
        });

        const submitOrderBtn = container.querySelector('#btn-submit-order');
        if (submitOrderBtn) {
          submitOrderBtn.addEventListener('click', (e) => {
            const cur = stageState[stage.id] || { attempts: 0, finished: false, isCorrect: false, orderIds: getOrderIds({}, stage) };
            cur.attempts += 1;
            const currentOrder = getOrderIds(cur, stage);
            const isMatch = JSON.stringify(currentOrder) === JSON.stringify(stage.correctOrder);
            if (isMatch) {
              cur.finished = true;
              cur.isCorrect = true;
              handleStageFinish(true, cur.attempts, e.clientX, e.clientY);
            } else if (cur.attempts >= 2) {
              cur.finished = true;
              cur.isCorrect = false;
              handleStageFinish(false, cur.attempts);
            }
            stageState[stage.id] = cur;
            render();
          });
        }

        function handleStageFinish(isOk, attempts, cx, cy) {
          if (isOk) {
            global.ProgressStore.awardStars(lesson.id, `u5_${stage.id}`, 3);
            if (callbacks && callbacks.onCelebrate) callbacks.onCelebrate(cx, cy);
          }
          global.ProgressStore.recordChallengeAnswer(lesson.id, stage.id, isOk, attempts);

          const doneAll = stages.every((s) => (s.id === stage.id ? true : stageState[s.id] && stageState[s.id].finished));
          if (doneAll) {
            global.ProgressStore.markUnitComplete(lesson.id, 'unit5');
            global.ProgressStore.grantBadge(`badge_${lesson.id}`, challenge.badgeName, challenge.badgeIcon);
          }
          if (callbacks && callbacks.onProgressChange) callbacks.onProgressChange();
        }

        container.querySelector('#btn-c-prev').addEventListener('click', () => {
          if (stageIdx > 0) { stageIdx -= 1; render(); }
        });
        container.querySelector('#btn-c-next').addEventListener('click', () => {
          if (stageIdx < stages.length - 1) { stageIdx += 1; render(); }
        });
        const goU6 = container.querySelector('#btn-go-unit6');
        if (goU6 && callbacks && callbacks.onGoUnit) {
          goU6.addEventListener('click', () => callbacks.onGoUnit(6));
        }
      }

      render();
    }
  };

  global.QuizEngine = QuizEngine;
})(window);
