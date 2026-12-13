(() => {
  const IS_FIREFOX = Boolean(chrome.runtime?.getURL?.('')?.startsWith('moz-extension://'));
  const TECH_CONSENT_STORAGE_KEY = 'mse_ff_tech_consent';
  const REQUIRED_HOST_ORIGINS = [
    'https://utmn.modeus.org/*',
    'https://fs.utmn.ru/adfs/*',
    'https://auth.modeus.org/*'
  ];

  async function syncTechTelemetryConsent() {
    if (!IS_FIREFOX || !chrome.storage?.local?.set) return;
    let allowed = true;
    try {
      if (chrome.permissions?.contains) {
        allowed = await chrome.permissions.contains({
          data_collection: ['technicalAndInteraction']
        });
      }
    } catch {
      allowed = true;
    }
    try {
      await chrome.storage.local.set({ [TECH_CONSENT_STORAGE_KEY]: Boolean(allowed) });
    } catch {
      // Игнорируем ошибки сохранения согласия
    }
  }

  async function syncPermissionBadge() {
    if (!chrome.permissions?.contains || !chrome.action?.setBadgeText) return;
    try {
      const hasAll = await chrome.permissions.contains({ origins: REQUIRED_HOST_ORIGINS });
      if (hasAll) {
        await chrome.action.setBadgeText({ text: '' });
        await chrome.action.setTitle?.({ title: 'Modeus Student Enhancer' });
      } else {
        await chrome.action.setBadgeText({ text: '!' });
        await chrome.action.setBadgeBackgroundColor?.({ color: '#d97706' });
        await chrome.action.setBadgeTextColor?.({ color: '#ffffff' });
        await chrome.action.setTitle?.({
          title: 'Modeus Student Enhancer — выдайте доступ к доменам Modeus/SSO'
        });
      }
    } catch {
      // Игнорируем ошибки обновления бейджа иконки
    }
  }

  async function reloadOpenModeusTabs() {
    if (!chrome.tabs?.query || !chrome.tabs?.reload) return;
    try {
      const tabs = await chrome.tabs.query({
        url: ['https://utmn.modeus.org/*', 'https://fs.utmn.ru/adfs/*']
      });
      for (const tab of tabs) {
        if (tab?.id) {
          await chrome.tabs.reload(tab.id).catch(() => {});
        }
      }
    } catch {
      // Игнорируем ошибки перезагрузки вкладок
    }
  }

  chrome.permissions?.onAdded?.addListener(async (added) => {
    await syncPermissionBadge();
    await syncTechTelemetryConsent();
    const origins = added?.origins || [];
    if (origins.some(origin => origin.includes('modeus.org') || origin.includes('utmn.ru'))) {
      await reloadOpenModeusTabs();
    }
  });

  chrome.permissions?.onRemoved?.addListener(() => {
    syncPermissionBadge();
    syncTechTelemetryConsent();
  });

  chrome.runtime?.onInstalled?.addListener(() => {
    syncPermissionBadge();
    syncTechTelemetryConsent();
  });

  chrome.runtime?.onStartup?.addListener(() => {
    syncPermissionBadge();
    syncTechTelemetryConsent();
  });

  syncPermissionBadge();
  syncTechTelemetryConsent();
})();
