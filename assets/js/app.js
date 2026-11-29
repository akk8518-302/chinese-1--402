/**
 * 網站主程式控制器
 * 負責載入 lessons.json、首頁儀表板、課程地圖、單元切換、錯題複習與慶祝特效。
 */
(function (global) {
  const MASCOT_QUOTES = {
    lele: {
      speaker: '積木小博士 樂樂：',
      text: '讀課文時先看懂自然段，再把相關段落組合成「意義段」，閱讀力就會大升級喔！'
    },
    wenwen: {
      speaker: '閱讀小精靈 文文：',
      text: '遇到不會的題目別緊張，先點開提示線索，回課文裡找證據就對了！'
    },
    qiqi: {
      speaker: '闖關小勇士 奇奇：',
      text: '完成每一課的綜合闖關，就能收集專屬積木勳章和滿滿的星星喔！'
    }
  };

  const ALL_BADGE_CATALOG = [
    { id: 'starter_star', name: '積木啟航星', icon: '🌟', desc: '累積 5 顆星星' },
    { id: 'star_collector', name: '小小星星收集家', icon: '✨', desc: '累積 25 顆星星' },
    { id: 'first_reader', name: '課文朗讀小精靈', icon: '📖', desc: '完成任一課課文導讀' },
    { id: 'match_master', name: '文義配對高手', icon: '🧩', desc: '完成任一課文義配對' }
  ];

  let catalogData = null;
  let activeLesson = null;
  let activeUnit = 1;

  const dom = {};

  function cacheDom() {
    dom.homeView = document.getElementById('home-view');
    dom.lessonView = document.getElementById('lesson-view');
    dom.errorBanner = document.getElementById('error-banner');
    dom.errorMessage = document.getElementById('error-message');

    dom.navSiteTitle = document.getElementById('nav-site-title');
    dom.navSemester = document.getElementById('nav-semester');
    dom.navTotalStars = document.getElementById('nav-total-stars');
    dom.navWrongCount = document.getElementById('nav-wrong-count');

    dom.heroSemesterTag = document.getElementById('hero-semester-tag');
    dom.heroWelcome = document.getElementById('hero-welcome');
    dom.mascotSpeaker = document.getElementById('mascot-speaker');
    dom.mascotQuote = document.getElementById('mascot-quote');

    dom.dashStars = document.getElementById('dash-stars');
    dom.dashBadgesCount = document.getElementById('dash-badges-count');
    dom.dashProgressText = document.getElementById('dash-progress-text');
    dom.dashProgressBar = document.getElementById('dash-progress-bar');
    dom.dashRecentTitle = document.getElementById('dash-recent-title');
    dom.btnResumeRecent = document.getElementById('btn-resume-recent');

    dom.badgesList = document.getElementById('badges-list');
    dom.courseMapGrid = document.getElementById('course-map-grid');

    dom.lessonNumBadge = document.getElementById('lesson-num-badge');
    dom.lessonMainTitle = document.getElementById('lesson-main-title');
    dom.lessonStarsEarned = document.getElementById('lesson-stars-earned');
    dom.unitContent = document.getElementById('unit-content');

    dom.wrongModal = document.getElementById('wrong-modal');
    dom.wrongModalBody = document.getElementById('wrong-modal-body');
    dom.clearModal = document.getElementById('clear-modal');
    dom.celebrationLayer = document.getElementById('celebration-layer');
    dom.btnToggleMotion = document.getElementById('btn-toggle-motion');
  }

  function applyReduceMotionUI() {
    const reduced = global.ProgressStore.getReduceMotion();
    document.body.classList.toggle('reduce-motion', reduced);
    dom.btnToggleMotion.textContent = reduced ? '✨ 動畫：關' : '✨ 動畫：開';
    dom.btnToggleMotion.setAttribute('aria-pressed', String(reduced));
  }

  function triggerCelebration(originX, originY) {
    if (global.ProgressStore.getReduceMotion()) return;
    const x = originX || window.innerWidth / 2;
    const y = originY || window.innerHeight / 2;
    const colors = ['#FF595E', '#FFCA3A', '#8AC926', '#1982C4', '#6A4C93'];

    const star = document.createElement('div');
    star.className = 'star-burst';
    star.textContent = '⭐';
    star.style.left = `${x}px`;
    star.style.top = `${y}px`;
    dom.celebrationLayer.appendChild(star);
    setTimeout(() => star.remove(), 1150);

    for (let i = 0; i < 14; i++) {
      const piece = document.createElement('div');
      piece.className = 'confetti-piece';
      piece.style.left = `${x}px`;
      piece.style.top = `${y}px`;
      piece.style.background = colors[i % colors.length];
      const angle = (Math.PI * 2 * i) / 14;
      const dist = 60 + Math.random() * 90;
      piece.style.setProperty('--tx', `${Math.cos(angle) * dist}px`);
      piece.style.setProperty('--ty', `${Math.sin(angle) * dist - 40}px`);
      piece.style.setProperty('--rot', `${Math.round(Math.random() * 540)}deg`);
      dom.celebrationLayer.appendChild(piece);
      setTimeout(() => piece.remove(), 1350);
    }
  }

  function showError(msg) {
    dom.homeView.classList.add('hidden');
    dom.lessonView.classList.add('hidden');
    dom.errorBanner.classList.remove('hidden');
    dom.errorMessage.textContent = msg;
  }

  function showHome() {
    dom.errorBanner.classList.add('hidden');
    dom.lessonView.classList.add('hidden');
    dom.homeView.classList.remove('hidden');
    activeLesson = null;
    renderHomeDashboard();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function renderHomeDashboard() {
    if (!catalogData) return;
    const state = global.ProgressStore.getState();
    const totalStars = global.ProgressStore.getTotalStars();

    dom.navTotalStars.textContent = totalStars;
    dom.dashStars.textContent = `${totalStars} 顆`;
    dom.navWrongCount.textContent = (state.wrongQuestions || []).length;
    dom.dashBadgesCount.textContent = `${(state.badges || []).length} 個`;

    // 計算學期總進度（僅計算已開放的課程，避免未製作課程影響或被誤標為完成）
    const availableLessons = (catalogData.lessons || []).filter((l) => l.status === 'available');
    let semesterPct = 0;
    if (availableLessons.length > 0) {
      const sumPct = availableLessons.reduce(
        (acc, l) => acc + global.ProgressStore.getLessonCompletionPercent(l.id),
        0
      );
      semesterPct = Math.round(sumPct / availableLessons.length);
    }
    dom.dashProgressText.textContent = `${semesterPct}%`;
    dom.dashProgressBar.style.width = `${semesterPct}%`;

    // 最近學習課程
    const recent = availableLessons.find((l) => l.id === state.recentLessonId);
    if (recent) {
      dom.dashRecentTitle.textContent = `第 ${recent.lessonNumber} 課《${recent.title}》`;
      dom.btnResumeRecent.classList.remove('hidden');
      dom.btnResumeRecent.onclick = () => openLesson(recent);
    } else {
      dom.dashRecentTitle.textContent = '尚未開始';
      dom.btnResumeRecent.classList.add('hidden');
    }

    // 徽章牆（含固定徽章 + 各課闖關徽章）
    const earnedMap = Object.fromEntries((state.badges || []).map((b) => [b.id, b]));
    const fullBadgeList = [...ALL_BADGE_CATALOG];
    (state.badges || []).forEach((b) => {
      if (!fullBadgeList.some((x) => x.id === b.id)) {
        fullBadgeList.push({ id: b.id, name: b.name, icon: b.icon || '🏅', desc: '課程闖關獲得' });
      }
    });

    dom.badgesList.innerHTML = fullBadgeList
      .map((b) => {
        const earned = Boolean(earnedMap[b.id]);
        return `
          <div class="badge-chip ${earned ? '' : 'locked'}" title="${b.desc}">
            <span style="font-size:1.35rem;">${b.icon}</span>
            <span>${b.name}${earned ? '' : '（未解鎖）'}</span>
          </div>
        `;
      })
      .join('');

    // 課程地圖卡片
    dom.courseMapGrid.innerHTML = (catalogData.lessons || [])
      .map((l) => {
        const isAvailable = l.status === 'available' && l.dataFile;
        const pct = isAvailable ? global.ProgressStore.getLessonCompletionPercent(l.id) : 0;
        const stars = isAvailable ? global.ProgressStore.getLessonStars(l.id) : 0;

        let statusBadge = '<span class="status-pill status-locked">🔒 尚未開放</span>';
        if (isAvailable) {
          if (pct === 100) statusBadge = '<span class="status-pill status-done">✅ 已完成</span>';
          else if (pct > 0) statusBadge = '<span class="status-pill status-doing">📖 學習中</span>';
          else statusBadge = '<span class="status-pill status-new">🌟 可開始</span>';
        }

        return `
          <article class="lego-card lesson-card ${isAvailable ? '' : 'is-locked'}">
            <div>
              <div class="lesson-card-top">
                <span class="lesson-num-pill" style="background:${l.themeColor || '#1982C4'};">第 ${l.lessonNumber} 課</span>
                ${statusBadge}
              </div>
              ${l.coverImage && isAvailable
                ? `<img class="lesson-cover" src="${l.coverImage}" alt="${l.title}" />`
                : `<div class="lesson-cover-placeholder">${isAvailable ? '📚' : '🔒'}</div>`
              }
              <h3>${l.title}</h3>
              <p>${l.subtitle || ''}</p>
            </div>
            <div class="lesson-card-footer">
              ${isAvailable ? `
                <div class="lesson-meta-row">
                  <span>完成度：${pct}%</span>
                  <span>⭐ ${stars} 顆</span>
                </div>
                <div class="progress-track" style="margin-top:0;">
                  <div class="progress-fill" style="width:${pct}%"></div>
                </div>
                <button class="btn-lego btn-blue btn-open-lesson" data-lesson-id="${l.id}" type="button">
                  ${pct > 0 ? '繼續學習 →' : '開始學習 →'}
                </button>
              ` : `
                <button class="btn-lego btn-soft" type="button" disabled>待老師加入教材后解鎖</button>
              `}
            </div>
          </article>
        `;
      })
      .join('');

    dom.courseMapGrid.querySelectorAll('.btn-open-lesson').forEach((btn) => {
      btn.addEventListener('click', () => {
        const target = availableLessons.find((l) => l.id === btn.dataset.lessonId);
        if (target) openLesson(target);
      });
    });
  }

  async function openLesson(lessonMeta) {
    try {
      const lessonData = await global.LessonEngine.loadLesson(lessonMeta.dataFile);
      activeLesson = lessonData;
      activeUnit = 1;

      global.ProgressStore.setRecentLesson(lessonData.id);
      dom.errorBanner.classList.add('hidden');
      dom.homeView.classList.add('hidden');
      dom.lessonView.classList.remove('hidden');

      dom.lessonNumBadge.textContent = `第 ${lessonData.lessonNumber} 課`;
      dom.lessonMainTitle.textContent = lessonData.title;

      updateLessonHeaderProgress();
      renderActiveUnit();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      showError(`載入「${lessonMeta.title}」時發生問題：${err.message}`);
    }
  }

  function updateLessonHeaderProgress() {
    if (!activeLesson) return;
    const rec = global.ProgressStore.getLessonRecord(activeLesson.id);
    const stars = global.ProgressStore.getLessonStars(activeLesson.id);
    dom.lessonStarsEarned.textContent = stars;
    dom.navTotalStars.textContent = global.ProgressStore.getTotalStars();
    dom.navWrongCount.textContent = (global.ProgressStore.getState().wrongQuestions || []).length;

    for (let i = 1; i <= 5; i++) {
      const checkEl = document.getElementById(`tab-check-${i}`);
      if (checkEl) {
        checkEl.textContent = rec.units && rec.units[`unit${i}`] ? '✅' : '';
      }
    }
  }

  function renderActiveUnit() {
    if (!activeLesson) return;

    document.querySelectorAll('.unit-tab').forEach((tab) => {
      tab.classList.toggle('active', Number(tab.dataset.unit) === activeUnit);
    });

    const callbacks = {
      onCelebrate: (x, y) => triggerCelebration(x, y),
      onProgressChange: () => updateLessonHeaderProgress(),
      onGoUnit: (unitNum) => {
        activeUnit = unitNum;
        renderActiveUnit();
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    };

    switch (activeUnit) {
      case 1:
        global.LessonEngine.renderUnit1(dom.unitContent, activeLesson, callbacks);
        break;
      case 2:
        global.LessonEngine.renderUnit2(dom.unitContent, activeLesson, callbacks);
        break;
      case 3:
        global.QuizEngine.renderDeepQuiz(dom.unitContent, activeLesson, callbacks);
        break;
      case 4:
        global.MatchingEngine.render(dom.unitContent, activeLesson, callbacks);
        break;
      case 5:
        global.QuizEngine.renderChallenge(dom.unitContent, activeLesson, callbacks);
        break;
      case 6:
        global.LessonEngine.renderUnit6(dom.unitContent, activeLesson, callbacks);
        break;
      default:
        global.LessonEngine.renderUnit1(dom.unitContent, activeLesson, callbacks);
    }
  }

  function openWrongReviewModal() {
    const state = global.ProgressStore.getState();
    const list = state.wrongQuestions || [];

    if (list.length === 0) {
      dom.wrongModalBody.innerHTML = `
        <div style="text-align:center; padding:24px 12px;">
          <div style="font-size:3rem;">🌟</div>
          <h3>太棒了！目前沒有錯題喔！</h3>
          <p class="hint-text">在「深層文意挑戰」答錯的題目會自動收錄到這裡，方便你隨時複習。</p>
        </div>
      `;
    } else {
      dom.wrongModalBody.innerHTML = `
        <p class="hint-text" style="margin-top:0;">共有 ${list.length} 題待複習，複習完可以點「已學會，移除此題」：</p>
        <div style="display:grid; gap:14px;">
          ${list.map((w) => `
            <div class="paragraph-card" style="margin:0;">
              <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:6px;">
                <span class="q-level-tag">《${w.lessonTitle}》· ${w.levelName}</span>
                <span class="hint-text">${w.paragraphRef}（${w.meaningSegmentRef}）</span>
              </div>
              <div style="font-weight:700; margin-bottom:8px;">${w.question}</div>
              <div style="font-size:0.9rem; color:#2B8A3E; margin-bottom:4px;"><strong>✅ 正確答案：</strong>${w.options[w.correctAnswer]}</div>
              <div style="font-size:0.9rem; margin-bottom:6px;"><strong>💡 詳細解析：</strong>${w.explanation}</div>
              <div class="evidence-box" style="margin-bottom:10px;"><strong>📖 課文依據：</strong>「${w.textEvidence}」</div>
              <button class="btn-lego btn-green btn-xs btn-remove-wrong" data-lid="${w.lessonId}" data-qid="${w.qId}" type="button">
                ✅ 我學會了，移出錯題本
              </button>
            </div>
          `).join('')}
        </div>
      `;

      dom.wrongModalBody.querySelectorAll('.btn-remove-wrong').forEach((btn) => {
        btn.addEventListener('click', () => {
          global.ProgressStore.removeWrongQuestion(btn.dataset.lid, btn.dataset.qid);
          renderHomeDashboard();
          updateLessonHeaderProgress();
          openWrongReviewModal();
        });
      });
    }

    dom.wrongModal.classList.remove('hidden');
  }

  function bindEvents() {
    document.getElementById('btn-home').addEventListener('click', showHome);
    document.getElementById('btn-back-home').addEventListener('click', showHome);
    document.getElementById('btn-error-home').addEventListener('click', showHome);

    document.querySelectorAll('.unit-tab').forEach((tab) => {
      tab.addEventListener('click', () => {
        activeUnit = Number(tab.dataset.unit);
        renderActiveUnit();
      });
    });

    document.querySelectorAll('.mascot-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const m = MASCOT_QUOTES[btn.dataset.mascot];
        if (m) {
          dom.mascotSpeaker.textContent = m.speaker;
          dom.mascotQuote.textContent = m.text;
        }
      });
    });

    dom.btnToggleMotion.addEventListener('click', () => {
      const next = !global.ProgressStore.getReduceMotion();
      global.ProgressStore.setReduceMotion(next);
      applyReduceMotionUI();
    });

    document.getElementById('btn-wrong-review').addEventListener('click', openWrongReviewModal);
    document.getElementById('btn-close-wrong').addEventListener('click', () => {
      dom.wrongModal.classList.add('hidden');
    });

    document.getElementById('btn-clear-data').addEventListener('click', () => {
      dom.clearModal.classList.remove('hidden');
    });
    document.getElementById('btn-cancel-clear').addEventListener('click', () => {
      dom.clearModal.classList.add('hidden');
    });
    document.getElementById('btn-confirm-clear').addEventListener('click', () => {
      global.ProgressStore.clearAllData();
      dom.clearModal.classList.add('hidden');
      showHome();
    });
  }

  async function init() {
    cacheDom();
    applyReduceMotionUI();
    bindEvents();

    try {
      const res = await fetch('data/lessons.json', { cache: 'no-store' });
      if (!res.ok) {
        throw new Error(`無法載入課程目錄 data/lessons.json (HTTP ${res.status})`);
      }
      catalogData = await res.json();
      if (!catalogData || !Array.isArray(catalogData.lessons)) {
        throw new Error('data/lessons.json 格式錯誤：缺少 lessons 陣列');
      }

      dom.navSiteTitle.textContent = catalogData.siteTitle || '國小402班國語科 AI 智慧互動學習網站';
      dom.navSemester.textContent = catalogData.semester || '';
      dom.heroSemesterTag.textContent = `${catalogData.semester || ''} · ${catalogData.className || '402班'}專屬`;
      if (catalogData.welcomeMessage) {
        dom.heroWelcome.textContent = catalogData.welcomeMessage;
      }

      renderHomeDashboard();
    } catch (err) {
      showError(`網站初始化失敗：${err.message}。請確認您是透過 HTTP 伺服器或 GitHub Pages 開啟本網站，且 data/lessons.json 格式正確。`);
    }
  }

  document.addEventListener('DOMContentLoaded', init);
})(window);
