/**
 * 學期學習進度系統 (localStorage)
 * 僅保存於同一瀏覽器及裝置，各課紀錄分開保存。
 */
(function (global) {
  const STORAGE_KEY = 'class402_mandarin_ai_progress_v1';

  const DEFAULT_STATE = {
    recentLessonId: null,
    reduceMotion: false,
    lessons: {},
    badges: [],
    wrongQuestions: []
  };

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return structuredClone(DEFAULT_STATE);
      const parsed = JSON.parse(raw);
      return {
        ...structuredClone(DEFAULT_STATE),
        ...parsed,
        lessons: parsed.lessons || {},
        badges: Array.isArray(parsed.badges) ? parsed.badges : [],
        wrongQuestions: Array.isArray(parsed.wrongQuestions) ? parsed.wrongQuestions : []
      };
    } catch (err) {
      console.warn('讀取學習紀錄失敗，使用預設值：', err);
      return structuredClone(DEFAULT_STATE);
    }
  }

  function saveState(state) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (err) {
      console.warn('儲存學習紀錄失敗：', err);
    }
  }

  function ensureLessonRecord(state, lessonId) {
    if (!state.lessons[lessonId]) {
      state.lessons[lessonId] = {
        units: {
          unit1: false,
          unit2: false,
          unit3: false,
          unit4: false,
          unit5: false
        },
        quizAnswers: {},      // { qId: { selected, isCorrect, attempts, level, meaningSegmentRef } }
        challengeAnswers: {}, // { cId: { isCorrect, attempts } }
        matchingBestScore: 0,
        earnedStarKeys: {},   // 防止重複作答無限刷星星：{ key: starAmount }
        lastStudiedAt: null
      };
    }
    return state.lessons[lessonId];
  }

  const ProgressStore = {
    getState() {
      return loadState();
    },

    getLessonRecord(lessonId) {
      const state = loadState();
      return ensureLessonRecord(state, lessonId);
    },

    setRecentLesson(lessonId) {
      const state = loadState();
      const rec = ensureLessonRecord(state, lessonId);
      rec.lastStudiedAt = new Date().toISOString();
      state.recentLessonId = lessonId;
      saveState(state);
    },

    markUnitComplete(lessonId, unitKey) {
      const state = loadState();
      const rec = ensureLessonRecord(state, lessonId);
      rec.units[unitKey] = true;
      rec.lastStudiedAt = new Date().toISOString();
      saveState(state);
      this.checkGlobalBadges(state);
    },

    /**
     * 獎勵星星：同一個 starKey 只取最高值，不會因重複作答無限累加，
     * 也不會因答錯而扣減已獲得的星星。
     */
    awardStars(lessonId, starKey, amount) {
      if (amount <= 0) return 0;
      const state = loadState();
      const rec = ensureLessonRecord(state, lessonId);
      const prev = rec.earnedStarKeys[starKey] || 0;
      if (amount > prev) {
        rec.earnedStarKeys[starKey] = amount;
        saveState(state);
        this.checkGlobalBadges(state);
        return amount - prev;
      }
      return 0;
    },

    getLessonStars(lessonId) {
      const rec = this.getLessonRecord(lessonId);
      return Object.values(rec.earnedStarKeys || {}).reduce((sum, v) => sum + v, 0);
    },

    getTotalStars() {
      const state = loadState();
      return Object.keys(state.lessons).reduce((total, id) => {
        const rec = state.lessons[id];
        const s = Object.values(rec.earnedStarKeys || {}).reduce((a, b) => a + b, 0);
        return total + s;
      }, 0);
    },

    recordQuizAnswer(lessonId, lessonTitle, questionObj, selectedIdx, isCorrect, attempts) {
      const state = loadState();
      const rec = ensureLessonRecord(state, lessonId);
      const prev = rec.quizAnswers[questionObj.id];

      // 保留最佳作答表現，不因重練而抹除原本的正確紀錄
      const bestCorrect = isCorrect || (prev && prev.isCorrect);
      rec.quizAnswers[questionObj.id] = {
        selected: selectedIdx,
        isCorrect: bestCorrect,
        lastAttemptCorrect: isCorrect,
        attempts: attempts,
        level: questionObj.level,
        meaningSegmentRef: questionObj.meaningSegmentRef
      };

      // 若本次最終仍答錯，加入錯題本（不重複堆疊同一題）
      if (!isCorrect) {
        const idx = state.wrongQuestions.findIndex(
          (w) => w.lessonId === lessonId && w.qId === questionObj.id
        );
        const entry = {
          lessonId,
          lessonTitle,
          qId: questionObj.id,
          level: questionObj.level,
          levelName: questionObj.levelName,
          question: questionObj.question,
          options: questionObj.options,
          correctAnswer: questionObj.answer,
          userAnswer: selectedIdx,
          explanation: questionObj.explanation,
          textEvidence: questionObj.textEvidence,
          paragraphRef: questionObj.paragraphRef,
          meaningSegmentRef: questionObj.meaningSegmentRef,
          timestamp: new Date().toISOString()
        };
        if (idx >= 0) {
          state.wrongQuestions[idx] = entry;
        } else {
          state.wrongQuestions.unshift(entry);
        }
      }

      saveState(state);
      this.checkGlobalBadges(state);
    },

    recordChallengeAnswer(lessonId, stageId, isCorrect, attempts) {
      const state = loadState();
      const rec = ensureLessonRecord(state, lessonId);
      const prev = rec.challengeAnswers[stageId];
      rec.challengeAnswers[stageId] = {
        isCorrect: isCorrect || (prev && prev.isCorrect),
        attempts
      };
      saveState(state);
    },

    recordMatchingScore(lessonId, score) {
      const state = loadState();
      const rec = ensureLessonRecord(state, lessonId);
      if (score > (rec.matchingBestScore || 0)) {
        rec.matchingBestScore = score;
      }
      rec.units.unit4 = true;
      saveState(state);
      this.checkGlobalBadges(state);
    },

    grantBadge(badgeId, badgeName, icon) {
      const state = loadState();
      if (!state.badges.some((b) => b.id === badgeId)) {
        state.badges.push({
          id: badgeId,
          name: badgeName,
          icon: icon || '🏅',
          earnedAt: new Date().toISOString()
        });
        saveState(state);
        return true;
      }
      return false;
    },

    checkGlobalBadges(existingState) {
      const state = existingState || loadState();
      let changed = false;

      const addIfMissing = (id, name, icon) => {
        if (!state.badges.some((b) => b.id === id)) {
          state.badges.push({ id, name, icon, earnedAt: new Date().toISOString() });
          changed = true;
        }
      };

      const totalStars = Object.values(state.lessons).reduce((sum, rec) => {
        return sum + Object.values(rec.earnedStarKeys || {}).reduce((a, b) => a + b, 0);
      }, 0);

      if (totalStars >= 5) addIfMissing('starter_star', '積木啟航星', '🌟');
      if (totalStars >= 25) addIfMissing('star_collector', '小小星星收集家', '✨');

      const anyUnit1 = Object.values(state.lessons).some((r) => r.units && r.units.unit1);
      if (anyUnit1) addIfMissing('first_reader', '課文朗讀小精靈', '📖');

      const anyUnit4 = Object.values(state.lessons).some((r) => r.units && r.units.unit4);
      if (anyUnit4) addIfMissing('match_master', '文義配對高手', '🧩');

      if (changed) saveState(state);
    },

    getLessonCompletionPercent(lessonId) {
      const rec = this.getLessonRecord(lessonId);
      const keys = ['unit1', 'unit2', 'unit3', 'unit4', 'unit5'];
      const doneCount = keys.filter((k) => rec.units[k]).length;
      return Math.round((doneCount / keys.length) * 100);
    },

    getReduceMotion() {
      return Boolean(loadState().reduceMotion);
    },

    setReduceMotion(val) {
      const state = loadState();
      state.reduceMotion = Boolean(val);
      saveState(state);
    },

    removeWrongQuestion(lessonId, qId) {
      const state = loadState();
      state.wrongQuestions = state.wrongQuestions.filter(
        (w) => !(w.lessonId === lessonId && w.qId === qId)
      );
      saveState(state);
    },

    clearAllData() {
      const reduceMotion = this.getReduceMotion();
      const fresh = structuredClone(DEFAULT_STATE);
      fresh.reduceMotion = reduceMotion;
      saveState(fresh);
    }
  };

  global.ProgressStore = ProgressStore;
})(window);
