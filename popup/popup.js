const toggle = document.getElementById('toggle');
const reloadBtn = document.getElementById('reload');
const autologinStatus = document.getElementById('autologin-status');
const resetVaultBtn = document.getElementById('reset-vault');
const permissionsWarning = document.getElementById('permissions-warning');
const permissionsMissingList = document.getElementById('permissions-missing-list');
const grantPermissionsBtn = document.getElementById('grant-permissions');

const REQUIRED_HOST_ORIGINS = [
  'https://utmn.modeus.org/*',
  'https://fs.utmn.ru/adfs/*',
  'https://auth.modeus.org/*'
];

const IS_FIREFOX = Boolean(chrome.runtime?.getURL?.('')?.startsWith('moz-extension://'));
let cachedMissingOrigins = [];

(async () => {
  const { enabled = true } = await chrome.storage.sync.get('enabled');
  toggle.checked = enabled;
  await Promise.all([updateAutologinUI(), updateHostPermissionsUI()]);
})();

function formatOriginLabel(origin) {
  try {
    return new URL(origin.replace(/\*$/, '')).hostname;
  } catch {
    return origin;
  }
}

async function updateHostPermissionsUI() {
  if (!permissionsWarning || !chrome.permissions?.contains) return;
  try {
    const checks = await Promise.all(
      REQUIRED_HOST_ORIGINS.map(async (origin) => ({
        origin,
        granted: await chrome.permissions.contains({ origins: [origin] })
      }))
    );
    cachedMissingOrigins = checks.filter(item => !item.granted).map(item => item.origin);
    if (permissionsMissingList) {
      permissionsMissingList.textContent = cachedMissingOrigins.map(formatOriginLabel).join(', ');
    }
    permissionsWarning.classList.toggle('is-visible', cachedMissingOrigins.length > 0);
  } catch (e) {
    console.warn('[MSE Popup] Ошибка проверки разрешений хостов:', e);
  }
}

async function updateAutologinUI() {
  try {
    const { mse_sso_vault } = await chrome.storage.local.get('mse_sso_vault');
    if (mse_sso_vault) {
      autologinStatus.textContent = 'Активен';
      autologinStatus.classList.add('active');
      resetVaultBtn.style.display = 'inline-block';
    } else {
      autologinStatus.textContent = 'Не настроен';
      autologinStatus.classList.remove('active');
      resetVaultBtn.style.display = 'none';
    }
  } catch (e) {
    console.warn('[MSE Popup] Ошибка чтения статуса автовхода:', e);
  }
}

async function notifyActiveTabEnabled(enabled) {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (tab?.id) {
      await chrome.tabs.sendMessage(tab.id, { type: 'mse:sync-enabled', enabled }).catch(() => {});
    }
    return tab;
  } catch {
    return null;
  }
}

toggle.addEventListener('change', async () => {
  const enabled = toggle.checked;
  await chrome.storage.sync.set({ enabled });
  await notifyActiveTabEnabled(enabled);
});

reloadBtn.addEventListener('click', async () => {
  try {
    const tab = await notifyActiveTabEnabled(toggle.checked);
    if (tab?.id) {
      await chrome.tabs.reload(tab.id);
    }
  } catch (e) {
    console.warn('[MSE Popup] Ошибка перезагрузки вкладки:', e);
  }
});

resetVaultBtn.addEventListener('click', async () => {
  try {
    await chrome.storage.local.remove(['mse_sso_vault', 'mse_sso_tried']);
    await updateAutologinUI();
  } catch (e) {
    console.warn('[MSE Popup] Ошибка сброса сейфа автовхода:', e);
  }
});

chrome.storage.onChanged.addListener((changes, areaName) => {
  if (areaName === 'local' && changes.mse_sso_vault) {
    updateAutologinUI();
  }
});

grantPermissionsBtn?.addEventListener('click', async () => {
  if (!chrome.permissions?.request) return;
  const originsToRequest = cachedMissingOrigins.length > 0 ? cachedMissingOrigins : REQUIRED_HOST_ORIGINS;
  try {
    // Запускаем запрос прав синхронно в рамках user-gesture; в Firefox сразу закрываем popup,
    // чтобы системный диалог подтверждения не оказывался спрятанным под окном попапа
    const requestPromise = chrome.permissions.request({ origins: originsToRequest });
    if (IS_FIREFOX && typeof window?.close === 'function') {
      setTimeout(() => window.close(), 50);
    }
    const granted = await requestPromise;
    await updateHostPermissionsUI();
    if (granted) {
      const tab = await notifyActiveTabEnabled(toggle.checked);
      if (tab?.id) {
        await chrome.tabs.reload(tab.id);
      }
    }
  } catch (e) {
    console.warn('[MSE Popup] Ошибка запроса разрешений хостов:', e);
  }
});
