/**
 * ═══════════════════════════════════════════════════════════
 * MARST SIGNUP PAGE SCRIPT
 * ═══════════════════════════════════════════════════════════
 */

'use strict';

(() => {
  /* ── State ── */
  const form = {
    nickname:        '',
    email:           '',
    password:        '',
    confirmPassword: '',
    inviteCode:      '',
    phone:           '',
    agreedToTerms:    false,
    agreedToPrivacy:  false,
    ipVerified:       false,
  };
  let currentStep = 1;
  let phoneTimer  = null;
  let phoneTimeLeft = 180;

  /* ── DOM refs ── */
  const steps = [1,2,3,4].map(n => document.getElementById(`step${n}`));
  const dots  = document.querySelectorAll('.step-dot');
  const lines = [
    document.getElementById('line-1-2'),
    document.getElementById('line-2-3'),
    document.getElementById('line-3-4'),
  ];

  /* ══════════════════════════════════════════
     STEP NAVIGATION
     ══════════════════════════════════════════ */
  function goTo(n) {
    steps.forEach((s, i) => {
      s.classList.toggle('active', i + 1 === n);
    });
    dots.forEach((dot, i) => {
      if (i + 1 < n)  { dot.classList.add('done');   dot.classList.remove('active'); dot.textContent = '✓'; }
      if (i + 1 === n){ dot.classList.add('active');  dot.classList.remove('done');  dot.textContent = i + 1; }
      if (i + 1 > n)  { dot.classList.remove('done','active'); dot.textContent = i + 1; }
    });
    lines.forEach((line, i) => {
      line.classList.toggle('done', i + 1 < n);
    });
    currentStep = n;
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  /* ══════════════════════════════════════════
     STEP 1 — 닉네임 & 비밀번호
     ══════════════════════════════════════════ */
  const nicknameInput = document.getElementById('nicknameInput');
  const emailPreview  = document.getElementById('emailPreview');
  const emailText     = document.getElementById('emailPreviewText');
  const nicknameHint  = document.getElementById('nicknameHint');

  nicknameInput.addEventListener('input', Marst.Utils.debounce(() => {
    const val = nicknameInput.value.trim();
    if (val.length >= 3) {
      const email = Marst.Utils.generateEmail(val);
      emailText.textContent = email;
      emailPreview.classList.add('has-value');
      form.nickname = val;
      form.email    = email;
      nicknameHint.textContent = `${val.length}/24자`;
      nicknameHint.className   = 'input-hint success';
    } else {
      emailText.textContent = '닉네임을 입력하면 자동 생성됩니다';
      emailPreview.classList.remove('has-value');
      nicknameHint.textContent = '영문, 숫자, 밑줄(_), 한글 사용 가능 · 3~24자';
      nicknameHint.className   = 'input-hint';
    }
  }, 200));

  /* Password Strength */
  const pwInput      = document.getElementById('passwordInput');
  const strengthFill = document.getElementById('strengthFill');
  const strengthLbl  = document.getElementById('strengthLabel');

  pwInput.addEventListener('input', () => {
    const pw = pwInput.value;
    form.password = pw;
    let score = 0;
    if (pw.length >= 8)              score++;
    if (/[A-Z]/.test(pw))            score++;
    if (/[0-9]/.test(pw))            score++;
    if (/[^A-Za-z0-9]/.test(pw))    score++;

    strengthFill.className = 'strength-fill';
    if (score <= 1) { strengthFill.classList.add('weak');   strengthLbl.textContent = '취약'; }
    else if (score <= 2) { strengthFill.classList.add('medium'); strengthLbl.textContent = '보통'; }
    else { strengthFill.classList.add('strong'); strengthLbl.textContent = '강함'; }
  });

  const confirmPw = document.getElementById('confirmPwInput');
  confirmPw.addEventListener('input', () => { form.confirmPassword = confirmPw.value; });

  /* Password toggles */
  [
    ['pwToggle1', 'passwordInput'],
    ['pwToggle2', 'confirmPwInput'],
  ].forEach(([btnId, inputId]) => {
    document.getElementById(btnId).addEventListener('click', () => {
      const inp = document.getElementById(inputId);
      inp.type = inp.type === 'password' ? 'text' : 'password';
    });
  });

  /* Step 1 Next */
  document.getElementById('step1Next').addEventListener('click', () => {
    const { valid, errors } = Marst.Auth.validateSignup({
      nickname:        form.nickname,
      password:        form.password,
      confirmPassword: form.confirmPassword,
      inviteCode:      'SKIP', // checked in step 3
      agreedToTerms:   true,
      agreedToPrivacy: true,
    });

    // Only check step-1 fields
    const s1Errors = errors.filter(e =>
      e.includes('닉네임') || e.includes('비밀번호')
    );

    if (s1Errors.length > 0) {
      s1Errors.forEach(err => Marst.Toast.show(err, 'error'));
      return;
    }
    goTo(2);
    simulateIPVerify();
  });

  /* ══════════════════════════════════════════
     STEP 2 — 인증
     ══════════════════════════════════════════ */
  function simulateIPVerify() {
    const desc   = document.getElementById('ipVerifyDesc');
    const status = document.getElementById('ipVerifyStatus');
    const block  = document.getElementById('ipVerifyBlock');
    let dots = 0;
    const interval = setInterval(() => {
      dots = (dots + 1) % 4;
      desc.textContent = '현재 접속 IP를 확인하는 중' + '.'.repeat(dots);
    }, 400);
    setTimeout(() => {
      clearInterval(interval);
      // Mock: IP 정상
      const mockIP = `${randInt(1,255)}.${randInt(1,255)}.${randInt(1,255)}.${randInt(1,255)}`;
      desc.textContent = `IP 확인 완료 · ${mockIP}`;
      status.textContent = '✓';
      status.style.color = '#10b981';
      block.classList.add('verified');
      block.querySelector('.verify-block__icon').innerHTML = '<span style="font-size:1.2rem;color:#10b981;">✓</span>';
      form.ipVerified = true;
      Marst.Toast.show('IP 인증이 완료되었습니다', 'success');
    }, 2000);
  }

  function randInt(min, max) { return Math.floor(Math.random() * (max - min + 1)) + min; }

  /* Phone code send */
  document.getElementById('sendPhoneCode').addEventListener('click', () => {
    const phone = document.getElementById('phoneInput').value.trim();
    if (!phone) { Marst.Toast.show('전화번호를 입력해주세요', 'warning'); return; }
    document.getElementById('phoneCodeGroup').style.display = 'flex';
    Marst.Toast.show('인증번호가 발송되었습니다 (mock)', 'success');
    startPhoneTimer();
  });

  function startPhoneTimer() {
    phoneTimeLeft = 180;
    if (phoneTimer) clearInterval(phoneTimer);
    const timerEl = document.getElementById('phoneTimer');
    phoneTimer = setInterval(() => {
      phoneTimeLeft--;
      const m = String(Math.floor(phoneTimeLeft / 60)).padStart(2,'0');
      const s = String(phoneTimeLeft % 60).padStart(2,'0');
      timerEl.textContent = `${m}:${s}`;
      if (phoneTimeLeft <= 0) { clearInterval(phoneTimer); timerEl.textContent = '만료됨'; }
    }, 1000);
  }

  document.getElementById('verifyPhoneCode').addEventListener('click', () => {
    const code = document.getElementById('phoneCodeInput').value;
    if (code === '123456' || code.length === 6) {
      Marst.Toast.show('전화번호 인증 완료', 'success');
      clearInterval(phoneTimer);
    } else {
      Marst.Toast.show('잘못된 인증번호입니다', 'error');
    }
  });

  document.getElementById('step2Back').addEventListener('click', () => goTo(1));
  document.getElementById('step2Next').addEventListener('click', () => {
    if (!form.ipVerified) { Marst.Toast.show('IP 인증을 기다려주세요', 'warning'); return; }
    goTo(3);
  });

  /* ══════════════════════════════════════════
     STEP 3 — 초대 코드 & 동의
     ══════════════════════════════════════════ */
  const inviteInput = document.getElementById('inviteCodeInput');
  inviteInput.addEventListener('input', () => {
    let v = inviteInput.value.toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (v.length > 4) v = v.substring(0,4) + '-' + v.substring(4,8);
    inviteInput.value = v;
    form.inviteCode = v;
  });

  document.getElementById('agreeTerms').addEventListener('change', e => { form.agreedToTerms = e.target.checked; });
  document.getElementById('agreePrivacy').addEventListener('change', e => { form.agreedToPrivacy = e.target.checked; });

  document.getElementById('step3Back').addEventListener('click', () => goTo(2));
  document.getElementById('step3Next').addEventListener('click', () => {
    if (!form.inviteCode || form.inviteCode.length < 4) {
      Marst.Toast.show('친구 초대 코드를 입력해주세요', 'error'); return;
    }
    if (!form.agreedToTerms) {
      Marst.Toast.show('이용약관에 동의해주세요', 'error'); return;
    }
    if (!form.agreedToPrivacy) {
      Marst.Toast.show('개인정보처리방침에 동의해주세요', 'error'); return;
    }
    completeSignup();
  });

  /* ══════════════════════════════════════════
     STEP 4 — 완료
     ══════════════════════════════════════════ */
  function completeSignup() {
    // 실제 서비스에선 API 호출
    const user = Marst.Auth.login(form.email, form.password);

    document.getElementById('completeEmail').textContent = form.email;
    document.getElementById('completeTierBadge').innerHTML = Marst.Badge.render('bronze');

    goTo(4);
    Marst.Toast.show('마르스터로 합류하셨습니다! ✦', 'success', 5000);

    // 파티클 효과
    spawnParticles();
  }

  function spawnParticles() {
    const colors = ['#ff6fff','#a855f7','#6366f1','#0ea5e9','#10b981'];
    for (let i = 0; i < 30; i++) {
      setTimeout(() => {
        const p = document.createElement('div');
        p.style.cssText = `
          position:fixed;
          left:${Math.random()*100}vw;
          top:${Math.random()*40 + 20}vh;
          width:${Math.random()*6+3}px;
          height:${Math.random()*6+3}px;
          background:${colors[Math.floor(Math.random()*colors.length)]};
          border-radius:50%;
          pointer-events:none;
          z-index:9998;
          animation:particleFall ${Math.random()*2+1}s ease-out forwards;
        `;
        document.body.appendChild(p);
        setTimeout(() => p.remove(), 3000);
      }, i * 60);
    }

    if (!document.getElementById('particleStyle')) {
      const style = document.createElement('style');
      style.id = 'particleStyle';
      style.textContent = `
        @keyframes particleFall {
          0%   { transform: translateY(0) scale(1); opacity: 1; }
          100% { transform: translateY(120px) scale(0); opacity: 0; }
        }
      `;
      document.head.appendChild(style);
    }
  }

})();
