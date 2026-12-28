if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' })
      .catch(error => console.warn('オフライン機能を有効にできませんでした。', error));
  });
}

(() => {
  const DISMISS_KEY = 'rollcalc_install_banner_dismissed';
  let deferredPrompt = null;
  let copyTimer = null;

  // iOS共有アイコン（□に上矢印）とホーム画面追加アイコン（□に＋）のSVG
  const SHARE_ICON_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12"/><path d="m7 8 5-5 5 5"/><path d="M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6"/></svg>';
  const ADD_HOME_ICON_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="4"/><path d="M12 8v8"/><path d="M8 12h8"/></svg>';
  const MORE_ICON_SVG = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></svg>';

  // PWA（ホーム画面アイコン）として起動しているかを判定
  function isStandalone() {
    return window.matchMedia('(display-mode: standalone)').matches
      || window.matchMedia('(display-mode: window-controls-overlay)').matches
      || window.navigator.standalone === true
      || document.referrer.startsWith('android-app://');
  }

  // OS・ブラウザ・アプリ内ブラウザを判定
  function detectEnvironment() {
    const ua = navigator.userAgent || '';
    const isIOS = /iPad|iPhone|iPod/.test(ua)
      || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    const isAndroid = /Android/i.test(ua);
    const isInApp = /Line\/|FBAN|FBAV|Instagram|Twitter|MicroMessenger|TikTok|BytedanceWebview|YJApp/i.test(ua);
    const isIOSChrome = isIOS && /CriOS/i.test(ua);
    const isIOSEdge = isIOS && /EdgiOS/i.test(ua);
    const isIOSFirefox = isIOS && /FxiOS/i.test(ua);
    const isIOSSafari = isIOS && !isIOSChrome && !isIOSEdge && !isIOSFirefox && !isInApp;

    return {
      isIOS,
      isAndroid,
      isInApp,
      isIOSChrome,
      isIOSEdge,
      isIOSFirefox,
      isIOSSafari
    };
  }

  function isBannerDismissed() {
    try {
      return sessionStorage.getItem(DISMISS_KEY) === '1';
    } catch {
      return false;
    }
  }

  function setBannerDismissed() {
    try {
      sessionStorage.setItem(DISMISS_KEY, '1');
    } catch {
      // プライベートブラウズ等でストレージが使えない場合は無視
    }
  }

  function getElements() {
    return {
      banner: document.getElementById('pwaInstallBanner'),
      bannerTitle: document.getElementById('pwaBannerTitle'),
      bannerDesc: document.getElementById('pwaBannerDesc'),
      installBtn: document.getElementById('pwaInstallButton'),
      dismissBtn: document.getElementById('pwaBannerDismiss'),
      modal: document.getElementById('pwaInstallModal'),
      modalTitle: document.getElementById('pwaModalTitle'),
      modalAlert: document.getElementById('pwaModalAlert'),
      modalLead: document.getElementById('pwaModalLead'),
      modalSteps: document.getElementById('pwaModalSteps'),
      copyUrlBtn: document.getElementById('pwaCopyUrlButton'),
      modalCloseIcon: document.getElementById('pwaModalCloseIcon'),
      modalDoneBtn: document.getElementById('pwaModalDoneButton')
    };
  }

  function updateBannerVisibility() {
    const { banner, bannerTitle, bannerDesc, installBtn } = getElements();
    if (!banner) return;

    if (isStandalone() || isBannerDismissed()) {
      banner.hidden = true;
      return;
    }

    const env = detectEnvironment();
    if (env.isInApp) {
      bannerTitle.textContent = 'アプリとしてホーム画面に追加';
      bannerDesc.textContent = '標準ブラウザで開くとアプリ化できます';
      installBtn.textContent = '手順を見る';
    } else if (env.isIOS) {
      bannerTitle.textContent = 'iPhoneにアプリをインストール';
      bannerDesc.textContent = 'ホーム画面から1タップ起動・オフライン対応';
      installBtn.textContent = '追加方法';
    } else if (deferredPrompt) {
      bannerTitle.textContent = 'アプリとしてインストール';
      bannerDesc.textContent = 'ホーム画面からすぐ起動・オフライン対応';
      installBtn.textContent = 'インストール';
    } else {
      bannerTitle.textContent = 'ホーム画面にアプリを追加';
      bannerDesc.textContent = 'お店でアイコンからすぐ起動・オフライン対応';
      installBtn.textContent = 'インストール';
    }

    banner.hidden = false;
  }

  function buildStepHtml(steps) {
    return steps.map((html, index) => (
      `<li class="install-step"><span class="install-step-num">${index + 1}</span><div class="install-step-body">${html}</div></li>`
    )).join('');
  }

  function openGuideModal() {
    const els = getElements();
    if (!els.modal) return;

    const env = detectEnvironment();
    let alertText = '';
    let leadText = 'ホーム画面に追加すると、ブラウザを開かずにアプリとしてすぐ起動でき、電波が悪い売り場でも使えます。';
    let showCopy = false;
    let steps = [];

    if (env.isInApp) {
      const targetBrowser = env.isIOS ? 'Safari' : 'Chrome';
      alertText = `現在はアプリ内ブラウザ（LINE・SNS等）で開かれているため、このままでは追加できない場合があります。画面のメニューから「${targetBrowser}で開く」を選ぶか、下のボタンでURLをコピーして${targetBrowser}で開いてください。`;
      showCopy = true;
    } else if (env.isIOSFirefox) {
      alertText = 'iOS版Firefoxからはホーム画面への追加に対応していない場合があります。Safariで開き直して操作してください。';
      showCopy = true;
    }

    if (env.isIOS && (env.isIOSChrome || env.isIOSEdge)) {
      els.modalTitle.textContent = 'iPhone / iPad で追加する手順';
      steps = [
        `画面右上（アドレスバー横）の <span class="install-inline-badge">${SHARE_ICON_SVG}共有</span> アイコンをタップします。`,
        `開いたメニューから <span class="install-inline-badge">${ADD_HOME_ICON_SVG}ホーム画面に追加</span> をタップします。`,
        '右上の <strong>「追加」</strong> をタップすると、ホーム画面にアプリアイコンが並びます。'
      ];
    } else if (env.isIOS) {
      els.modalTitle.textContent = 'iPhone / iPad（Safari）で追加';
      steps = [
        `Safari画面下の <span class="install-inline-badge">${SHARE_ICON_SVG}共有</span> ボタンをタップします。（見つからない場合は <span class="install-inline-badge">${MORE_ICON_SVG}</span> 内、iPadは画面右上にあります）`,
        `メニューを下にスクロールして <span class="install-inline-badge">${ADD_HOME_ICON_SVG}ホーム画面に追加</span> をタップします。`,
        '右上の <strong>「追加」</strong> をタップすれば完了です。次回からはホーム画面のアイコンで開けます。'
      ];
    } else if (env.isAndroid) {
      els.modalTitle.textContent = 'Android で追加する手順';
      steps = [
        'Chrome等のブラウザ右上にあるメニュー（<strong>⋮</strong>）をタップします。',
        'メニュー内の <strong>「アプリをインストール」</strong> または <strong>「ホーム画面に追加」</strong> をタップします。',
        '確認画面で <strong>「インストール」</strong> を選ぶとホーム画面に追加されます。'
      ];
    } else {
      els.modalTitle.textContent = 'アプリとして追加する手順';
      steps = [
        'アドレスバー右端のインストールアイコン、またはブラウザ右上のメニューを開きます。',
        '<strong>「アプリをインストール」</strong>（または「ホーム画面に追加」）を選択すると、独立したアプリとして起動できます。'
      ];
    }

    if (alertText) {
      els.modalAlert.textContent = alertText;
      els.modalAlert.hidden = false;
    } else {
      els.modalAlert.hidden = true;
    }

    els.modalLead.textContent = leadText;
    els.modalSteps.innerHTML = buildStepHtml(steps);
    els.copyUrlBtn.hidden = !showCopy;
    els.copyUrlBtn.textContent = 'URLをコピー';
    els.modal.hidden = false;
  }

  function closeGuideModal() {
    const { modal } = getElements();
    if (modal) modal.hidden = true;
  }

  async function handleInstallClick() {
    if (deferredPrompt) {
      const promptEvent = deferredPrompt;
      deferredPrompt = null;
      try {
        await promptEvent.prompt();
        const choice = await promptEvent.userChoice;
        if (choice && choice.outcome === 'accepted') {
          updateBannerVisibility();
          return;
        }
      } catch (error) {
        console.warn('インストールダイアログの表示に失敗しました。', error);
      }
      updateBannerVisibility();
      return;
    }

    openGuideModal();
  }

  async function handleCopyUrl() {
    const { copyUrlBtn } = getElements();
    if (!copyUrlBtn) return;

    const url = window.location.href;
    let copied = false;

    if (navigator.clipboard && navigator.clipboard.writeText) {
      try {
        await navigator.clipboard.writeText(url);
        copied = true;
      } catch {
        copied = false;
      }
    }

    if (!copied) {
      const tempInput = document.createElement('input');
      tempInput.value = url;
      tempInput.setAttribute('readonly', '');
      tempInput.style.position = 'fixed';
      tempInput.style.opacity = '0';
      document.body.appendChild(tempInput);
      tempInput.select();
      try {
        copied = document.execCommand('copy');
      } catch {
        copied = false;
      }
      document.body.removeChild(tempInput);
    }

    copyUrlBtn.textContent = copied ? 'URLをコピーしました ✓' : 'アドレスバーからコピーしてください';
    if (copyTimer) clearTimeout(copyTimer);
    copyTimer = setTimeout(() => {
      copyUrlBtn.textContent = 'URLをコピー';
    }, 2500);
  }

  function initInstallUI() {
    const els = getElements();
    if (!els.banner) return;

    els.installBtn.addEventListener('click', handleInstallClick);
    els.dismissBtn.addEventListener('click', () => {
      setBannerDismissed();
      updateBannerVisibility();
    });
    els.modalCloseIcon.addEventListener('click', closeGuideModal);
    els.modalDoneBtn.addEventListener('click', closeGuideModal);
    els.copyUrlBtn.addEventListener('click', handleCopyUrl);

    els.modal.addEventListener('click', event => {
      if (event.target === els.modal) closeGuideModal();
    });

    document.addEventListener('keydown', event => {
      if (event.key === 'Escape' && !els.modal.hidden) {
        closeGuideModal();
      }
    });

    const standaloneQuery = window.matchMedia('(display-mode: standalone)');
    if (standaloneQuery.addEventListener) {
      standaloneQuery.addEventListener('change', updateBannerVisibility);
    }

    updateBannerVisibility();
  }

  window.addEventListener('beforeinstallprompt', event => {
    event.preventDefault();
    deferredPrompt = event;
    updateBannerVisibility();
  });

  window.addEventListener('appinstalled', () => {
    deferredPrompt = null;
    closeGuideModal();
    const { banner } = getElements();
    if (banner) banner.hidden = true;
  });

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initInstallUI);
  } else {
    initInstallUI();
  }
})();
