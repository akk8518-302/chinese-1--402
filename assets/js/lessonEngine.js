/**
 * 課程引擎：負責載入、驗證各課 JSON，並渲染第一、二、六單元
 */
(function (global) {
  function validateLessonData(data) {
    const required = ['id', 'lessonNumber', 'title', 'unit1_reading', 'unit2_meaningSegments', 'unit3_deepQuiz', 'unit4_matching', 'unit5_challenge'];
    for (const key of required) {
      if (!data || data[key] === undefined || data[key] === null) {
        return `課程資料缺少必要欄位：${key}`;
      }
    }
    if (!Array.isArray(data.unit1_reading.paragraphs) || data.unit1_reading.paragraphs.length === 0) {
      return '第一單元課文段落 (unit1_reading.paragraphs) 格式錯誤或為空。';
    }
    if (!Array.isArray(data.unit2_meaningSegments) || data.unit2_meaningSegments.length === 0) {
      return '第二單元意義段 (unit2_meaningSegments) 格式錯誤或為空。';
    }
    if (!Array.isArray(data.unit3_deepQuiz) || data.unit3_deepQuiz.length === 0) {
      return '第三單元深層文意題目 (unit3_deepQuiz) 格式錯誤或為空。';
    }
    return null;
  }

  function escapeRegExp(str) {
    return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  function formatParagraphWithHighlights(para, showHighlights) {
    let html = para.text;
    if (showHighlights && Array.isArray(para.highlights)) {
      para.highlights.forEach((h, idx) => {
        if (!h.phrase) return;
        const regex = new RegExp(escapeRegExp(h.phrase), 'g');
        html = html.replace(
          regex,
          `<mark class="highlight-phrase" title="${h.note || ''}" data-note-idx="${idx}">${h.phrase}</mark>`
        );
      });
    }
    return html;
  }

  const LessonEngine = {
    async loadLesson(dataFile) {
      const res = await fetch(dataFile, { cache: 'no-store' });
      if (!res.ok) {
        throw new Error(`無法讀取教材檔案 (${dataFile})，HTTP 狀態碼：${res.status}`);
      }
      const data = await res.json();
      const errMsg = validateLessonData(data);
      if (errMsg) {
        throw new Error(errMsg);
      }
      return data;
    },

    renderUnit1(container, lesson, callbacks) {
      let showHighlights = true;
      let showTips = true;

      function render() {
        const rec = global.ProgressStore.getLessonRecord(lesson.id);
        const isDone = rec.units.unit1;

        container.innerHTML = `
          <div class="lego-card">
            <div class="reading-header">
              <div>
                <span class="semester-tag">${lesson.genre || '課文'} · 作者：${lesson.author || '教師編撰'}</span>
                <h2 style="margin:4px 0 10px;">📖 第一單元：課文導讀 — 《${lesson.title}》</h2>
                <p style="margin:0 0 12px; color:var(--text-sub);">${lesson.unit1_reading.intro || lesson.summary || ''}</p>
                <div style="display:flex; gap:10px; flex-wrap:wrap;">
                  <button class="btn-lego btn-yellow btn-xs" id="btn-toggle-hl" type="button">
                    ${showHighlights ? '✨ 重要語句標示：開' : '✨ 重要語句標示：關'}
                  </button>
                  <button class="btn-lego btn-soft btn-xs" id="btn-toggle-tips" type="button">
                    ${showTips ? '💡 段落導讀提示：開' : '💡 段落導讀提示：關'}
                  </button>
                </div>
              </div>
              <div>
                ${lesson.themeImage ? `<img class="reading-theme-img" src="${lesson.themeImage}" alt="${lesson.title} 主題圖片" />` : ''}
              </div>
            </div>

            <div>
              ${lesson.unit1_reading.paragraphs.map((p) => `
                <article class="paragraph-card">
                  <div class="para-head">
                    <span class="para-num-tag">第 ${p.number} 自然段</span>
                  </div>
                  <p class="para-text">${formatParagraphWithHighlights(p, showHighlights)}</p>
                  ${showHighlights && Array.isArray(p.highlights) && p.highlights.length > 0 ? `
                    <div class="highlight-note-box">
                      ${p.highlights.map((h) => `<div><strong>🌟 語句賞析「${h.phrase}」：</strong>${h.note}</div>`).join('')}
                    </div>
                  ` : ''}
                  ${showTips && p.guideTip ? `
                    <div class="guide-tip-box">
                      <strong>🔍 閱讀小提示：</strong>${p.guideTip}
                    </div>
                  ` : ''}
                </article>
              `).join('')}
            </div>

            <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:12px; margin-top:20px;">
              <span class="hint-text">${isDone ? '✅ 你已經完成課文導讀囉！' : '讀完每一段後，按下按鈕領取閱讀星星！'}</span>
              <button class="btn-lego btn-green" id="btn-complete-u1" type="button">
                ${isDone ? '前往第二單元：意義段探索 →' : '✅ 我讀完課文了！前往意義段探索 →'}
              </button>
            </div>
          </div>
        `;

        container.querySelector('#btn-toggle-hl').addEventListener('click', () => {
          showHighlights = !showHighlights;
          render();
        });
        container.querySelector('#btn-toggle-tips').addEventListener('click', () => {
          showTips = !showTips;
          render();
        });
        container.querySelector('#btn-complete-u1').addEventListener('click', (e) => {
          const gained = global.ProgressStore.awardStars(lesson.id, 'u1_read', 3);
          global.ProgressStore.markUnitComplete(lesson.id, 'unit1');
          if (gained > 0 && callbacks && callbacks.onCelebrate) {
            callbacks.onCelebrate(e.clientX, e.clientY);
          }
          if (callbacks && callbacks.onProgressChange) callbacks.onProgressChange();
          if (callbacks && callbacks.onGoUnit) callbacks.onGoUnit(2);
        });
      }

      render();
    },

    renderUnit2(container, lesson, callbacks) {
      const segments = lesson.unit2_meaningSegments || [];
      const paragraphs = lesson.unit1_reading.paragraphs || [];
      let expandedId = segments[0] ? segments[0].id : null;

      // 小型互動分類練習：隨機挑 3 個自然段讓學生點選對應哪個意義段
      const classifyChecks = {}; // { paraNum: selectedSegNum }

      function render() {
        const rec = global.ProgressStore.getLessonRecord(lesson.id);
        const isDone = rec.units.unit2;

        container.innerHTML = `
          <div class="lego-card" style="margin-bottom:20px;">
            <h2 style="margin:0 0 6px;">🧱 第二單元：意義段探索</h2>
            <p class="hint-text" style="margin:0 0 18px;">
              一篇文章由好幾個「自然段」組成，把講同一件主要事情的自然段合併起來，就是「意義段」。點開積木卡片看看各段的關聯吧！
            </p>

            <div class="segments-grid">
              ${segments.map((seg) => {
                const isOpen = expandedId === seg.id;
                return `
                  <div class="lego-card segment-card" style="padding:18px 20px; box-shadow:0 4px 0 rgba(43,45,66,0.08);">
                    <div class="segment-top">
                      <div style="display:flex; align-items:center; gap:10px; flex-wrap:wrap;">
                        <span class="segment-badge">第 ${seg.segmentNumber} 意義段</span>
                        <h3 style="margin:0; font-size:1.18rem;">${seg.title}</h3>
                      </div>
                      <div style="display:flex; align-items:center; gap:8px;">
                        <span class="segment-paras">涵蓋自然段：第 ${seg.paragraphs.join('、')} 段</span>
                        <button class="btn-lego btn-soft btn-xs btn-toggle-seg" data-seg-id="${seg.id}" type="button">
                          ${isOpen ? '收合 ▲' : '展開重點 ▼'}
                        </button>
                      </div>
                    </div>

                    <p style="margin:6px 0;"><strong>🌟 核心概念：</strong>${seg.coreConcept}</p>

                    ${isOpen ? `
                      <div class="segment-detail-grid">
                        <div class="seg-info-box">
                          <strong>📝 主要內容</strong>
                          <div>${seg.mainContent}</div>
                        </div>
                        <div class="seg-info-box">
                          <strong>📌 重要事件或觀念</strong>
                          <ul style="margin:4px 0 0; padding-left:18px;">
                            ${(seg.keyPoints || []).map((kp) => `<li>${kp}</li>`).join('')}
                          </ul>
                        </div>
                        <div class="seg-info-box">
                          <strong>🔗 與其他意義段的關聯</strong>
                          <div>${seg.relationToOthers}</div>
                        </div>
                      </div>
                    ` : ''}
                  </div>
                `;
              }).join('')}
            </div>

            <div class="paragraph-card" style="background:#F8F9FA;">
              <h3 style="margin:0 0 8px;">🎯 段落分類小試身手</h3>
              <p class="hint-text" style="margin:0 0 12px;">請試著判斷下列自然段分別屬於哪一個意義段：</p>
              <div style="display:grid; gap:10px;">
                ${paragraphs.slice(0, 4).map((p) => {
                  const correctSeg = segments.find((s) => s.paragraphs.includes(p.number));
                  const chosen = classifyChecks[p.number];
                  const isCorrect = chosen && correctSeg && chosen === correctSeg.segmentNumber;
                  return `
                    <div style="background:#FFF; padding:12px 14px; border-radius:12px; border:2px solid var(--border-soft);">
                      <div style="font-weight:700; margin-bottom:8px;">第 ${p.number} 自然段：「${p.text.slice(0, 34)}……」</div>
                      <div style="display:flex; gap:8px; flex-wrap:wrap; align-items:center;">
                        ${segments.map((s) => `
                          <button
                            type="button"
                            class="btn-lego btn-xs ${chosen === s.segmentNumber ? (isCorrect ? 'btn-green' : 'btn-red') : 'btn-soft'} btn-classify"
                            data-para="${p.number}"
                            data-seg="${s.segmentNumber}"
                          >
                            第 ${s.segmentNumber} 意義段
                          </button>
                        `).join('')}
                        ${chosen ? `<span style="font-size:0.85rem; font-weight:700;">${isCorrect ? '✅ 答對了！' : '💡 再看一次意義段涵蓋的自然段喔！'}</span>` : ''}
                      </div>
                    </div>
                  `;
                }).join('')}
              </div>
            </div>

            <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:12px; margin-top:20px;">
              <span class="hint-text">${isDone ? '✅ 已完成意義段探索！' : '探索完各意義段後，前往 16 題深層文意挑戰！'}</span>
              <button class="btn-lego btn-green" id="btn-complete-u2" type="button">
                前往第三單元：深層文意挑戰 →
              </button>
            </div>
          </div>
        `;

        container.querySelectorAll('.btn-toggle-seg').forEach((btn) => {
          btn.addEventListener('click', () => {
            const id = btn.dataset.segId;
            expandedId = expandedId === id ? null : id;
            render();
          });
        });

        container.querySelectorAll('.btn-classify').forEach((btn) => {
          btn.addEventListener('click', () => {
            classifyChecks[Number(btn.dataset.para)] = Number(btn.dataset.seg);
            render();
          });
        });

        container.querySelector('#btn-complete-u2').addEventListener('click', (e) => {
          const gained = global.ProgressStore.awardStars(lesson.id, 'u2_segments', 3);
          global.ProgressStore.markUnitComplete(lesson.id, 'unit2');
          if (gained > 0 && callbacks && callbacks.onCelebrate) {
            callbacks.onCelebrate(e.clientX, e.clientY);
          }
          if (callbacks && callbacks.onProgressChange) callbacks.onProgressChange();
          if (callbacks && callbacks.onGoUnit) callbacks.onGoUnit(3);
        });
      }

      render();
    },

    renderUnit6(container, lesson, callbacks) {
      const rec = global.ProgressStore.getLessonRecord(lesson.id);
      const state = global.ProgressStore.getState();
      const questions = lesson.unit3_deepQuiz || [];
      const answers = rec.quizAnswers || {};
      const answeredKeys = Object.keys(answers);
      const correctCount = answeredKeys.filter((k) => answers[k].isCorrect).length;
      const accuracy = answeredKeys.length > 0 ? Math.round((correctCount / answeredKeys.length) * 100) : 0;
      const completion = global.ProgressStore.getLessonCompletionPercent(lesson.id);

      const levelInfo = [
        { key: 'A', name: 'A. 基礎理解' },
        { key: 'B', name: 'B. 意義段理解' },
        { key: 'C', name: 'C. 深層推論' },
        { key: 'D', name: 'D. 全文統整' }
      ];

      // 統計本課錯題與需要加強的意義段
      const lessonWrongs = (state.wrongQuestions || []).filter((w) => w.lessonId === lesson.id);
      const weakSegmentsMap = {};
      lessonWrongs.forEach((w) => {
        const seg = w.meaningSegmentRef || '全課綜合';
        weakSegmentsMap[seg] = (weakSegmentsMap[seg] || 0) + 1;
      });
      const weakSegments = Object.entries(weakSegmentsMap);

      const unitNames = [
        { key: 'unit1', label: '1. 課文導讀' },
        { key: 'unit2', label: '2. 意義段探索' },
        { key: 'unit3', label: '3. 深層文意挑戰' },
        { key: 'unit4', label: '4. 文義摘要配對' },
        { key: 'unit5', label: '5. 綜合闖關' }
      ];

      container.innerHTML = `
        <div class="lego-card">
          <div class="section-header">
            <h2 style="margin:0;">📊 第六單元：《${lesson.title}》學習成果報告</h2>
            <button class="btn-lego btn-yellow btn-sm" id="btn-retry-lesson" type="button">🔄 重新挑戰本課</button>
          </div>

          <div class="outcomes-grid">
            <div class="stat-card lego-card" style="box-shadow:none; background:var(--card-soft);">
              <div class="stat-icon">📈</div>
              <div class="stat-info">
                <span class="stat-label">本課完成進度</span>
                <strong class="stat-value">${completion}%</strong>
              </div>
            </div>
            <div class="stat-card lego-card" style="box-shadow:none; background:var(--card-soft);">
              <div class="stat-icon">🎯</div>
              <div class="stat-info">
                <span class="stat-label">深層文意正確率</span>
                <strong class="stat-value">${accuracy}% (${correctCount}/${answeredKeys.length})</strong>
              </div>
            </div>
            <div class="stat-card lego-card" style="box-shadow:none; background:var(--card-soft);">
              <div class="stat-icon">⭐</div>
              <div class="stat-info">
                <span class="stat-label">本課累積星星</span>
                <strong class="stat-value">${global.ProgressStore.getLessonStars(lesson.id)} 顆</strong>
              </div>
            </div>
          </div>

          <div class="paragraph-card">
            <h3 style="margin:0 0 10px;">✅ 各單元完成情形</h3>
            <div style="display:flex; flex-wrap:wrap; gap:10px;">
              ${unitNames.map((u) => {
                const ok = rec.units && rec.units[u.key];
                return `<span class="status-pill ${ok ? 'status-done' : 'status-locked'}" style="padding:8px 14px; font-size:0.9rem;">${ok ? '✅' : '⏳'} ${u.label}</span>`;
              }).join('')}
            </div>
          </div>

          <div class="paragraph-card">
            <h3 style="margin:0 0 12px;">📚 各難度層級表現（16 題深層文意挑戰）</h3>
            ${levelInfo.map((lv) => {
              const totalLv = questions.filter((q) => q.level === lv.key).length;
              const okLv = questions.filter((q) => q.level === lv.key && answers[q.id] && answers[q.id].isCorrect).length;
              const pct = totalLv > 0 ? Math.round((okLv / totalLv) * 100) : 0;
              return `
                <div class="level-bar-row">
                  <div class="level-bar-head">
                    <span>${lv.name}</span>
                    <span>答對 ${okLv} / ${totalLv} 題 (${pct}%)</span>
                  </div>
                  <div class="progress-track">
                    <div class="progress-fill" style="width:${pct}%"></div>
                  </div>
                </div>
              `;
            }).join('')}
          </div>

          <div class="paragraph-card">
            <h3 style="margin:0 0 10px;">🔍 需要加強的意義段</h3>
            ${weakSegments.length === 0
              ? `<p style="margin:0; color:#2B8A3E; font-weight:700;">🌟 太厲害了！目前沒有需要特別加強的意義段！</p>`
              : `<div style="display:flex; flex-wrap:wrap; gap:10px;">
                  ${weakSegments.map(([seg, cnt]) => `<span class="status-pill status-new" style="padding:6px 14px;">📌 ${seg}（錯題 ${cnt} 題）</span>`).join('')}
                </div>`
            }
          </div>

          <div class="paragraph-card">
            <h3 style="margin:0 0 10px;">📝 本課錯題紀錄</h3>
            ${lessonWrongs.length === 0
              ? `<p style="margin:0; color:var(--text-sub);">目前沒有錯題紀錄，繼續保持喔！</p>`
              : `<div style="display:grid; gap:12px;">
                  ${lessonWrongs.map((w) => `
                    <div style="background:#FFF; padding:14px; border-radius:12px; border:2px solid #FFD8A8;">
                      <div style="font-weight:700; margin-bottom:4px;">[${w.levelName}] ${w.question}</div>
                      <div style="font-size:0.88rem; color:#2B8A3E;"><strong>正確答案：</strong>${w.options[w.correctAnswer]}</div>
                      <div style="font-size:0.88rem; color:var(--text-sub); margin-top:4px;"><strong>解析：</strong>${w.explanation}</div>
                    </div>
                  `).join('')}
                </div>`
            }
          </div>
        </div>
      `;

      container.querySelector('#btn-retry-lesson').addEventListener('click', () => {
        // 重新挑戰不會刪除原本已獲得的星星與徽章紀錄，直接帶學生回到第三單元重練
        if (callbacks && callbacks.onGoUnit) {
          callbacks.onGoUnit(3);
        }
      });
    }
  };

  global.LessonEngine = LessonEngine;
})(window);
