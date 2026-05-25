/**
 * ═══════════════════════════════════════════════════════════
 * MARST GLOBAL JAVASCRIPT
 * Core Platform Engine v1.0.0
 * ═══════════════════════════════════════════════════════════
 */

'use strict';

/* ══════════════════════════════════════════
   MARST CORE NAMESPACE
   ══════════════════════════════════════════ */
const Marst = (() => {

  /* ── Constants ── */
  const EMAIL_DOMAIN = '@MarstWeb.com';
  const SERVICES = ['chat', 'video', 'blog', 'map', 'studio', 'domain', 'web-studio', 'preview'];

  /* ── Tier System ── */
  const TIERS = [
    { id: 'mast',        label: '다중우주군단',  threshold: null,   color: '#ff6fff', cssClass: 'mast'        },
    { id: 'multiverse',  label: '다중우주',      threshold: 0.001,  color: '#ff6fff', cssClass: 'multiverse'  },
    { id: 'secret',      label: 'Secret',        threshold: 0.1,    color: '#c084fc', cssClass: 'secret'      },
    { id: 'mystery',     label: '미스터리',       threshold: 1,      color: '#a855f7', cssClass: 'mystery'     },
    { id: 'blackhole',   label: '블랙홀',         threshold: 5,      color: '#6366f1', cssClass: 'blackhole'   },
    { id: 'space',       label: '스페이스',       threshold: 10,     color: '#0ea5e9', cssClass: 'space'       },
    { id: 'darkenergy',  label: '암흑에너지',      threshold: 20,     color: '#7c3aed', cssClass: 'darkenergy'  },
    { id: 'cloud',       label: '클라우드',       threshold: 30,     color: '#38bdf8', cssClass: 'cloud'       },
    { id: 'network',     label: '시스템네트워크',  threshold: 40,     color: '#06b6d4', cssClass: 'network'     },
    { id: 'ruby',        label: '루비',           threshold: 50,     color: '#e11d48', cssClass: 'ruby'        },
    { id: 'diamond',     label: '다이아몬드',      threshold: 60,     color: '#93c5fd', cssClass: 'diamond'     },
    { id: 'emerald',     label: '에메랄드',        threshold: 70,     color: '#10b981', cssClass: 'emerald'     },
    { id: 'gold',        label: '골드',            threshold: 80,     color: '#f59e0b', cssClass: 'gold'        },
    { id: 'silver',      label: '실버',            threshold: 90,     color: '#94a3b8', cssClass: 'silver'      },
    { id: 'bronze',      label: '브론즈',          threshold: 100,    color: '#b45309', cssClass: 'bronze'      },
  ];

  /* ── Plan System (등급) ── */
  const PLANS = {
    heavy:  { label: 'Heavy',  percentileMax: 0.1  },
    normal: { label: '일반',   percentileMax: 70   },
    tiny:   { label: 'Tiny',   percentileMax: 100  },
  };

  /* ── In-Memory State (실제 서비스에선 DB 연동) ── */
  const _state = {
    currentUser:   null,
    isLoggedIn:    false,
    tempFiles:     {},   // 임시 파일 저장소
    searchHistory: [],
  };

  /* ══════════════════════════════════════════
     UTILITY FUNCTIONS
     ══════════════════════════════════════════ */
  const Utils = {
    /**
     * 닉네임 → Marst 이메일 생성
     * @param {string} nickname
     * @returns {string}
     */
    generateEmail(nickname) {
      const sanitized = nickname.trim().toLowerCase().replace(/[^a-z0-9_.]/g, '');
      return sanitized + EMAIL_DOMAIN;
    },

    /**
     * 초대 코드 생성 (8자리 영숫자)
     * @param {string} userId
     * @returns {string}
     */
    generateInviteCode(userId) {
      const base = userId.substring(0, 4).toUpperCase();
      const rand = Math.random().toString(36).substring(2, 6).toUpperCase();
      return `${base}-${rand}`;
    },

    /**
     * Activity Score 계산
     * Formula: (N_web × 100) + (ΣComments / ΣPosts × N_invited_with_IP)
     * @param {Object} data
     * @returns {number}
     */
    calcActivityScore({ nWeb = 0, totalComments = 0, totalPosts = 1, nInvitedWithIP = 0 }) {
      const base = nWeb * 100;
      const ratio = totalPosts > 0 ? totalComments / totalPosts : 0;
      const bonus = ratio * nInvitedWithIP;
      return Math.round(base + bonus);
    },

    /**
     * 상위 퍼센타일 → 티어 반환
     * @param {number} percentile  (0 ~ 100)
     * @returns {Object} tier
     */
    getTierByPercentile(percentile) {
      for (const tier of TIERS) {
        if (tier.threshold === null) continue;
        if (percentile <= tier.threshold) return tier;
      }
      return TIERS[TIERS.length - 1]; // bronze
    },

    /**
     * 상위 퍼센타일 → 플랜 반환
     * @param {number} percentile
     * @returns {Object} plan
     */
    getPlanByPercentile(percentile) {
      if (percentile <= PLANS.heavy.percentileMax) return PLANS.heavy;
      if (percentile <= PLANS.normal.percentileMax) return PLANS.normal;
      return PLANS.tiny;
    },

    /**
     * IP 중복 필터 (실제 서비스에선 서버 사이드)
     * @param {Array} invites - [{userId, ip, location}]
     * @returns {number} valid count
     */
    filterValidInvites(invites) {
      const seenIPs = new Set();
      let count = 0;
      for (const invite of invites) {
        if (!seenIPs.has(invite.ip)) {
          seenIPs.add(invite.ip);
          count++;
        }
      }
      return count;
    },

    /**
     * 임시 파일 ID 생성
     * @returns {string}
     */
    generateTempId() {
      return 'tmp_' + Date.now() + '_' + Math.random().toString(36).substring(2, 8);
    },

    /**
     * 입력값 새니타이즈 (XSS 방지)
     * @param {string} str
     * @returns {string}
     */
    sanitize(str) {
      const map = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
      return str.replace(/[&<>"']/g, m => map[m]);
    },

    /**
     * 디바운스
     */
    debounce(fn, delay = 300) {
      let timer;
      return (...args) => {
        clearTimeout(timer);
        timer = setTimeout(() => fn(...args), delay);
      };
    },

    /**
     * 숫자 포맷 (1000 → 1K)
     */
    formatNumber(n) {
      if (n >= 1_000_000) return (n / 1_000_000).toFixed(1) + 'M';
      if (n >= 1_000)     return (n / 1_000).toFixed(1) + 'K';
      return String(n);
    },
  };

  /* ══════════════════════════════════════════
     AUTH MODULE
     ══════════════════════════════════════════ */
  const Auth = {
    /**
     * 회원가입 유효성 검사
     * @param {Object} formData
     * @returns {{ valid: boolean, errors: string[] }}
     */
    validateSignup({ nickname, password, confirmPassword, inviteCode, agreedToTerms, agreedToPrivacy }) {
      const errors = [];

      if (!nickname || nickname.length < 3)
        errors.push('닉네임은 3자 이상이어야 합니다.');
      if (!/^[a-zA-Z0-9_가-힣]+$/.test(nickname))
        errors.push('닉네임에 허용되지 않는 문자가 포함되어 있습니다.');
      if (!password || password.length < 8)
        errors.push('비밀번호는 8자 이상이어야 합니다.');
      if (password !== confirmPassword)
        errors.push('비밀번호가 일치하지 않습니다.');
      if (!inviteCode || inviteCode.length < 4)
        errors.push('친구 초대 코드를 입력해주세요.');
      if (!agreedToTerms)
        errors.push('이용약관에 동의해주세요.');
      if (!agreedToPrivacy)
        errors.push('개인정보처리방침에 동의해주세요.');

      return { valid: errors.length === 0, errors };
    },

    /**
     * 로그인 처리 (mock)
     */
    login(email, password) {
      // 실제 서비스에서는 API 호출
      const mockUser = {
        id: 'user_' + Math.random().toString(36).substring(2, 10),
        nickname: email.split('@')[0],
        email,
        tier: 'bronze',
        tierPercentile: 95,
        activityScore: 0,
        inviteCode: null,
        badgeEnabled: false,
        createdAt: new Date().toISOString(),
      };
      mockUser.inviteCode = Utils.generateInviteCode(mockUser.id);
      _state.currentUser = mockUser;
      _state.isLoggedIn = true;
      sessionStorage.setItem('marst_session', JSON.stringify(mockUser));
      return mockUser;
    },

    /**
     * 로그아웃
     */
    logout() {
      _state.currentUser = null;
      _state.isLoggedIn = false;
      sessionStorage.removeItem('marst_session');
      window.location.href = 'signup.html';
    },

    /**
     * 세션 복원
     */
    restoreSession() {
      try {
        const raw = sessionStorage.getItem('marst_session');
        if (raw) {
          _state.currentUser = JSON.parse(raw);
          _state.isLoggedIn = true;
        }
      } catch (e) {
        console.warn('[Marst] Session restore failed:', e);
      }
      return _state.currentUser;
    },

    /**
     * 보호된 페이지 가드
     */
    requireAuth(redirectTo = 'signup.html') {
      const user = Auth.restoreSession();
      if (!user) {
        window.location.href = redirectTo;
        return null;
      }
      return user;
    },
  };

  /* ══════════════════════════════════════════
     SEARCH ENGINE (Gateway)
     ══════════════════════════════════════════ */
  const Search = {
    /**
     * 입력 파싱 — @유저 / #프로젝트 / !공지 / 일반 / 고급쿼리
     * @param {string} query
     * @returns {{ type: string, value: string, meta: Object }}
     */
    parse(query) {
      const q = query.trim();

      // Easter Egg
      if (q === '스트 마') return { type: 'easter', value: q, meta: {} };

      // 고급 쿼리: "Marst Code Preview in [분야] at [등급] but tier is [티어]"
      const advancedMatch = q.match(
        /^Marst\s+Code\s+Preview\s+in\s+(.+?)\s+at\s+(.+?)\s+but\s+tier\s+is\s+(.+)$/i
      );
      if (advancedMatch) {
        return {
          type: 'advanced',
          value: q,
          meta: {
            field: advancedMatch[1].trim(),
            grade: advancedMatch[2].trim(),
            tier:  advancedMatch[3].trim(),
          },
        };
      }

      // @ 유저
      if (q.startsWith('@')) return { type: 'user', value: q.slice(1), meta: {} };
      // # 프로젝트
      if (q.startsWith('#')) return { type: 'project', value: q.slice(1), meta: {} };
      // ! 공지
      if (q.startsWith('!')) return { type: 'notice', value: q.slice(1), meta: {} };

      return { type: 'general', value: q, meta: {} };
    },

    /**
     * 검색 실행 (mock)
     * @param {string} query
     * @returns {Promise<Object>}
     */
    async execute(query) {
      const parsed = Search.parse(query);

      // Easter Egg
      if (parsed.type === 'easter') {
        EasterEgg.activate();
        return { type: 'easter', results: [] };
      }

      // Advanced Query
      if (parsed.type === 'advanced') {
        return await Search._advancedQuery(parsed.meta);
      }

      // 실제 서비스에선 API 호출
      return { type: parsed.type, query: parsed.value, results: [] };
    },

    async _advancedQuery({ field, grade, tier }) {
      // 실제: DB 쿼리
      // Mock 데이터 반환
      return {
        type: 'advanced',
        field, grade, tier,
        results: [
          { user: 'cosmos_dev', tier: 'mystery',  project: `${field} 프로젝트 #1`, status: 'building' },
          { user: 'star_coder', tier: 'blackhole', project: `${field} 도구 #2`,     status: 'building' },
        ],
      };
    },

    /**
     * Ctrl+Shift+Space+Enter 핸들러 등록
     */
    registerShortcut(inputEl, callback) {
      const keys = new Set();
      document.addEventListener('keydown', (e) => {
        keys.add(e.key);
        if (
          keys.has('Control') &&
          keys.has('Shift') &&
          keys.has(' ') &&
          keys.has('Enter') &&
          document.activeElement === inputEl
        ) {
          e.preventDefault();
          callback(inputEl.value);
          keys.clear();
        }
      });
      document.addEventListener('keyup', (e) => keys.delete(e.key));
    },
  };

  /* ══════════════════════════════════════════
     TEMP FILE SYSTEM (Studio)
     ══════════════════════════════════════════ */
  const TempFS = {
    /**
     * 임시 파일 생성 — 편집 시작 시 호출
     */
    create(projectId, content = '') {
      const tempId = Utils.generateTempId();
      _state.tempFiles[tempId] = {
        id: tempId,
        projectId,
        content,
        lastModified: Date.now(),
      };
      console.log(`[TempFS] Created temp file: ${tempId} for project: ${projectId}`);
      return tempId;
    },

    /**
     * 임시 파일 업데이트 (자동저장)
     */
    update(tempId, content) {
      if (!_state.tempFiles[tempId]) return false;
      _state.tempFiles[tempId].content = content;
      _state.tempFiles[tempId].lastModified = Date.now();
      return true;
    },

    /**
     * 저장 버튼 → DB 커밋 + 임시파일 삭제
     */
    commit(tempId) {
      const file = _state.tempFiles[tempId];
      if (!file) return null;
      // 실제 서비스에선 API POST to DB
      const committed = { ...file, savedAt: Date.now() };
      delete _state.tempFiles[tempId];
      console.log(`[TempFS] Committed to DB: ${file.projectId}`);
      return committed;
    },

    /**
     * 임시파일 삭제 (취소 시)
     */
    discard(tempId) {
      if (_state.tempFiles[tempId]) {
        delete _state.tempFiles[tempId];
        console.log(`[TempFS] Discarded: ${tempId}`);
        return true;
      }
      return false;
    },
  };

  /* ══════════════════════════════════════════
     EASTER EGG — "스트 마"
     ══════════════════════════════════════════ */
  const EasterEgg = {
    overlay: null,

    /**
     * 오버레이 활성화
     */
    activate() {
      if (!EasterEgg.overlay) EasterEgg._build();
      EasterEgg.overlay.classList.add('active');
      EasterEgg._renderMap();
    },

    deactivate() {
      if (EasterEgg.overlay) EasterEgg.overlay.classList.remove('active');
    },

    /**
     * 오버레이 DOM 생성
     */
    _build() {
      const el = document.createElement('div');
      el.className = 'easter-overlay';
      el.innerHTML = `
        <button class="easter-close" id="easterClose">✕</button>
        <div class="easter-header">⬡ 다중우주군단 현황판 ⬡</div>
        <div class="easter-subtitle">MULTIVERSE COMMAND CENTER · OPERATOR ONLY</div>
        <div id="easterMap" style="width:90%;max-width:900px;height:420px;border-radius:16px;overflow:hidden;border:1px solid rgba(255,111,255,0.2);background:rgba(10,22,40,0.8);">
          <div style="display:flex;align-items:center;justify-content:center;height:100%;flex-direction:column;gap:16px;">
            <div class="cosmic-loader"></div>
            <span style="font-family:var(--font-mono);font-size:0.75rem;color:var(--text-muted);letter-spacing:0.15em;">LOADING MULTIVERSE MAP...</span>
          </div>
        </div>
        <div id="easterStats" style="margin-top:28px;width:90%;max-width:900px;display:grid;grid-template-columns:repeat(4,1fr);gap:16px;"></div>
      `;
      document.body.appendChild(el);
      EasterEgg.overlay = el;

      document.getElementById('easterClose').addEventListener('click', EasterEgg.deactivate);
      el.addEventListener('click', (e) => { if (e.target === el) EasterEgg.deactivate(); });
    },

    /**
     * 현황판 렌더링 (mock stats)
     */
    _renderMap() {
      const stats = [
        { label: '총 마르스터', value: '12,847', icon: '◈' },
        { label: '다중우주 등급', value: '1',     icon: '⬡' },
        { label: '실시간 활성',  value: '3,241',  icon: '◉' },
        { label: '오늘 신규',    value: '128',    icon: '✦' },
      ];
      const statsEl = document.getElementById('easterStats');
      if (!statsEl) return;
      statsEl.innerHTML = stats.map(s => `
        <div style="background:rgba(13,31,56,0.8);border:1px solid rgba(255,111,255,0.15);border-radius:12px;padding:20px;text-align:center;">
          <div style="font-size:1.5rem;margin-bottom:8px;">${s.icon}</div>
          <div style="font-family:var(--font-display);font-size:1.4rem;font-weight:800;color:#ff6fff;">${s.value}</div>
          <div style="font-size:0.75rem;color:var(--text-muted);letter-spacing:0.08em;margin-top:4px;">${s.label}</div>
        </div>
      `).join('');

      // map placeholder — 실제 서비스에선 Google Maps API
      setTimeout(() => {
        const mapEl = document.getElementById('easterMap');
        if (mapEl) {
          mapEl.innerHTML = `
            <div style="width:100%;height:100%;display:flex;align-items:center;justify-content:center;background:radial-gradient(ellipse at center, rgba(99,102,241,0.15) 0%,transparent 70%),var(--bg-deep);flex-direction:column;gap:12px;">
              <div style="font-family:var(--font-display);font-size:0.85rem;letter-spacing:0.2em;color:rgba(255,111,255,0.6);">WORLD MAP — IP DISTRIBUTION</div>
              <div style="font-family:var(--font-mono);font-size:0.7rem;color:var(--text-muted);">Google Maps API 연동 필요 · API Key 설정 후 활성화</div>
            </div>
          `;
        }
      }, 1500);
    },
  };

  /* ══════════════════════════════════════════
     BADGE SYSTEM
     ══════════════════════════════════════════ */
  const Badge = {
    /**
     * 티어 뱃지 HTML 생성
     * @param {string} tierId
     * @returns {string}
     */
    render(tierId) {
      const tier = TIERS.find(t => t.id === tierId) || TIERS[TIERS.length - 1];
      const icons = {
        mast:        '⬡',
        multiverse:  '✦',
        secret:      '◈',
        mystery:     '◉',
        blackhole:   '⬤',
        space:       '◎',
        darkenergy:  '◆',
        cloud:       '◇',
        network:     '◈',
        ruby:        '◆',
        diamond:     '◇',
        emerald:     '◆',
        gold:        '◈',
        silver:      '◎',
        bronze:      '◉',
      };
      return `<span class="tier-badge tier-badge--${tier.cssClass}">${icons[tier.id] || '◈'} ${tier.label}</span>`;
    },

    /**
     * 다이아몬드 이상인지 (시스템 뱃지 착용 가능)
     */
    canEquip(tierId) {
      const tier = TIERS.find(t => t.id === tierId);
      if (!tier || tier.threshold === null) return true;
      return tier.threshold <= 60; // 다이아몬드 = 60%
    },
  };

  /* ══════════════════════════════════════════
     MARTHON EXPORT
     (실제 구현은 별도 Marthon 엔진과 연동)
     ══════════════════════════════════════════ */
  const Marthon = {
    /**
     * HTML/JS 결과물 → Marthon 포맷 변환 (stub)
     * @param {string} html
     * @param {string} js
     * @returns {Object} MarthonBundle
     */
    convert(html, js = '') {
      // Marthon 엔진 연동 시 실제 변환 로직 삽입
      return {
        format:  'marthon/v1',
        created: new Date().toISOString(),
        payload: {
          html: btoa(unescape(encodeURIComponent(html))),
          js:   js ? btoa(unescape(encodeURIComponent(js))) : null,
        },
        meta: {
          size:       html.length + js.length,
          compressed: Math.round((html.length + js.length) * 0.6),
        },
      };
    },

    /**
     * Marthon 번들 → 다운로드
     */
    download(bundle, filename = 'project') {
      const json = JSON.stringify(bundle, null, 2);
      const blob = new Blob([json], { type: 'application/json' });
      const url  = URL.createObjectURL(blob);
      const a    = document.createElement('a');
      a.href     = url;
      a.download = `${filename}.marthon`;
      a.click();
      URL.revokeObjectURL(url);
    },
  };

  /* ══════════════════════════════════════════
     URL SYSTEM
     ══════════════════════════════════════════ */
  const MaUrl = {
    /**
     * 프로젝트 URL 생성
     * @param {string} userId
     * @param {string} pageSlug
     * @param {string|null} customDomain
     * @returns {string}
     */
    build(userId, pageSlug, customDomain = null) {
      if (customDomain) return `https://${customDomain}/marst.com`;
      return `https://MarstWeb/${userId}/${pageSlug}/marst.com`;
    },
  };

  /* ══════════════════════════════════════════
     NOTIFICATIONS (Toast)
     ══════════════════════════════════════════ */
  const Toast = {
    _container: null,

    _getContainer() {
      if (!Toast._container) {
        Toast._container = document.createElement('div');
        Toast._container.style.cssText =
          'position:fixed;top:80px;right:24px;z-index:9999;display:flex;flex-direction:column;gap:10px;pointer-events:none;';
        document.body.appendChild(Toast._container);
      }
      return Toast._container;
    },

    show(message, type = 'info', duration = 3000) {
      const colors = {
        info:    { bg: 'rgba(14,165,233,0.12)',  border: 'rgba(14,165,233,0.3)',  text: '#7dd3fc', icon: 'ℹ' },
        success: { bg: 'rgba(16,185,129,0.12)',  border: 'rgba(16,185,129,0.3)',  text: '#6ee7b7', icon: '✓' },
        warning: { bg: 'rgba(245,158,11,0.12)',  border: 'rgba(245,158,11,0.3)',  text: '#fcd34d', icon: '⚠' },
        error:   { bg: 'rgba(239,68,68,0.12)',   border: 'rgba(239,68,68,0.3)',   text: '#fca5a5', icon: '✕' },
      };
      const c = colors[type] || colors.info;
      const el = document.createElement('div');
      el.style.cssText = `
        display:flex;align-items:center;gap:10px;
        padding:12px 18px;
        background:${c.bg};
        border:1px solid ${c.border};
        border-radius:10px;
        font-family:var(--font-ui);
        font-size:0.88rem;
        color:${c.text};
        backdrop-filter:blur(16px);
        pointer-events:all;
        transform:translateX(120%);
        transition:transform 0.3s cubic-bezier(0.4,0,0.2,1);
        max-width:320px;
      `;
      el.innerHTML = `<span style="font-size:1rem;">${c.icon}</span><span>${Utils.sanitize(message)}</span>`;
      Toast._getContainer().appendChild(el);
      requestAnimationFrame(() => { el.style.transform = 'translateX(0)'; });
      setTimeout(() => {
        el.style.transform = 'translateX(120%)';
        setTimeout(() => el.remove(), 300);
      }, duration);
    },
  };

  /* ══════════════════════════════════════════
     INIT
     ══════════════════════════════════════════ */
  function init() {
    // 세션 복원
    Auth.restoreSession();

    // 검색창 이스터에그 리스너 (검색창이 있는 페이지에서만)
    const searchInputs = document.querySelectorAll('.gateway-search, [data-marst-search]');
    searchInputs.forEach(input => {
      input.addEventListener('keydown', async (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          const result = await Search.execute(input.value);
          if (result.type === 'easter') return; // Easter Egg이 직접 처리
          // 결과 렌더링은 각 페이지의 search handler에서
          input.dispatchEvent(new CustomEvent('marst:search', { detail: result, bubbles: true }));
        }
      });

      // 고급 쿼리 단축키
      Search.registerShortcut(input, async (query) => {
        const result = await Search.execute(query);
        Toast.show(`심층 탐색 실행: ${result.field || query}`, 'info');
        input.dispatchEvent(new CustomEvent('marst:deep-search', { detail: result, bubbles: true }));
      });
    });

    console.log('[Marst] Platform engine initialized ✦');
  }

  /* ══════════════════════════════════════════
     PUBLIC API
     ══════════════════════════════════════════ */
  return {
    init,
    Utils,
    Auth,
    Search,
    TempFS,
    EasterEgg,
    Badge,
    Marthon,
    MaUrl,
    Toast,
    TIERS,
    PLANS,
    get state() { return { ..._state }; },
  };
})();

/* ── Auto-init on DOM ready ── */
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', Marst.init);
} else {
  Marst.init();
}
