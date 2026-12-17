(async () => {
    // Проверка глобального переключателя расширения
    const { enabled = true } = await chrome.storage.sync.get({ enabled: true });
    if (!enabled) return;

    function isAuthLogoutError(href, lowerHref, pageText) {
        return href.includes('/oauth2_error.do') && (
            lowerHref.includes('oautherrorcode=access_denied') ||
            lowerHref.includes('opbs') ||
            lowerHref.includes('missing') ||
            pageText.includes('состояния сессии') ||
            pageText.includes('missing session state') ||
            pageText.includes('доступ запрещен') ||
            pageText.includes('access_denied')
        );
    }

    async function handleAuthModeusErrorPage() {
        if (window.self !== window.top) return;

        const href = window.location.href;
        const lowerHref = href.toLowerCase();
        const pageText = (document.body?.textContent || '').toLowerCase();

        // 1. Ошибка при выходе: auth.modeus.org/oidc/logout -> oauth2_error.do
        if (isAuthLogoutError(href, lowerHref, pageText)) {
            await chrome.storage.local.set({ mse_manual_logout_once: true });
            window.location.replace('https://fs.utmn.ru/adfs/ls/?wa=wsignout1.0');
            return;
        }

        // 2. Обычные ошибки входа (/retry.do и прочие /oauth2_error.do): мгновенный возврат в Modeus
        const isRetryUrl = href.includes('/retry.do') || href.includes('/oauth2_error.do');
        const hasAuthErrorText = document.body?.textContent?.includes('AUTHENTICATION ERROR');
        if (!isRetryUrl && !hasAuthErrorText) return;

        const RETRY_WINDOW_MS = 10000;
        const now = Date.now();
        const lastRetryTime = Number(sessionStorage.getItem('mse_retry_timestamp') || 0);
        const prevCount = Number(sessionStorage.getItem('mse_retry_count') || 0);
        const retryCount = (now - lastRetryTime < RETRY_WINDOW_MS) ? prevCount + 1 : 1;

        sessionStorage.setItem('mse_retry_timestamp', String(now));
        sessionStorage.setItem('mse_retry_count', String(retryCount));

        if (retryCount === 1) {
            window.location.replace('https://utmn.modeus.org/');
            return;
        }

        renderRetryRecoveryButton();
    }

    // --- Обработка ошибок auth.modeus.org (retry.do / oauth2_error.do) ---
    if (window.location.hostname === 'auth.modeus.org') {
        await handleAuthModeusErrorPage();
        return;
    }

    function renderRetryRecoveryButton() {
        const btnId = 'mse-retry-recovery-btn';
        if (document.getElementById(btnId)) return;
        ensureSsoStyles();

        const btn = document.createElement('a');
        btn.id = btnId;
        btn.className = 'mse-sso-retry-btn';
        btn.href = 'https://utmn.modeus.org/';
        btn.textContent = 'Попробовать снова (Вернуться в Modeus)';

        btn.addEventListener('click', () => {
            sessionStorage.removeItem('mse_retry_count');
            sessionStorage.removeItem('mse_retry_timestamp');
        });

        const target = document.querySelector('.card, .error-container, #content, .content, main, .form-container') || document.body;
        target.appendChild(btn);
    }

    // --- Обработка страницы выхода ADFS на fs.utmn.ru (wa=wsignout1.0) ---
    if (window.location.href.includes('wa=wsignout')) {
        if (window.self === window.top) {
            await chrome.storage.local.set({ mse_manual_logout_once: true });
            window.location.replace('https://utmn.modeus.org/#mse_logout=1');
        }
        return;
    }

    // --- Форма авторизации Microsoft ADFS на fs.utmn.ru ---
    const usernameInput = document.querySelector('#userNameInput') || document.querySelector('input[name="UserName"]');
    const passwordInput = document.querySelector('#passwordInput') || document.querySelector('input[name="Password"]');
    const submitButton = document.querySelector('#submitButton') || document.querySelector('input[type="submit"], button[type="submit"]');
    const loginForm = document.querySelector('#loginForm') || submitButton?.form;

    if (!usernameInput || !passwordInput || !loginForm) return;

    function getVaultMaxAgeMs() {
        return 90 * 24 * 60 * 60 * 1000; // TTL автоочистки сейфа (90 дней)
    }

    function isVaultExpired(vault, now = Date.now()) {
        if (!vault || typeof vault.updatedAt !== 'number' || !Number.isFinite(vault.updatedAt)) {
            return true;
        }
        return (now - vault.updatedAt) > getVaultMaxAgeMs();
    }

    // Вспомогательные криптографические функции (Web Crypto API: AES-GCM 256-bit)
    function bufferToBase64(buffer) {
        const bytes = new Uint8Array(buffer);
        let binary = '';
        for (let i = 0; i < bytes.byteLength; i++) {
            binary += String.fromCharCode(bytes[i]);
        }
        return btoa(binary);
    }

    function base64ToBuffer(base64) {
        const binary = atob(base64);
        const bytes = new Uint8Array(binary.length);
        for (let i = 0; i < binary.length; i++) {
            bytes[i] = binary.charCodeAt(i);
        }
        return bytes;
    }

    async function encryptCredentials(username, password) {
        const key = await crypto.subtle.generateKey(
            { name: 'AES-GCM', length: 256 },
            true,
            ['encrypt', 'decrypt']
        );
        const iv = crypto.getRandomValues(new Uint8Array(12));
        const payloadText = JSON.stringify({ username, password });
        const encoded = new TextEncoder().encode(payloadText);
        const ciphertextBuffer = await crypto.subtle.encrypt(
            { name: 'AES-GCM', iv },
            key,
            encoded
        );
        const keyJwk = await crypto.subtle.exportKey('jwk', key);
        return {
            ciphertextBase64: bufferToBase64(ciphertextBuffer),
            ivBase64: bufferToBase64(iv),
            keyJwk,
            updatedAt: Date.now()
        };
    }

    async function decryptCredentials(vault) {
        if (!vault?.ciphertextBase64 || !vault?.ivBase64 || !vault?.keyJwk) return null;
        if (isVaultExpired(vault)) return null;
        try {
            const key = await crypto.subtle.importKey(
                'jwk',
                vault.keyJwk,
                { name: 'AES-GCM', length: 256 },
                false,
                ['decrypt']
            );
            const iv = base64ToBuffer(vault.ivBase64);
            const ciphertext = base64ToBuffer(vault.ciphertextBase64);
            const decryptedBuffer = await crypto.subtle.decrypt(
                { name: 'AES-GCM', iv },
                key,
                ciphertext
            );
            const decryptedText = new TextDecoder().decode(decryptedBuffer);
            return JSON.parse(decryptedText);
        } catch {
            return null;
        }
    }

    // Безопасная эмуляция пользовательского ввода (React/Angular/Vanilla friendly)
    function setInputValue(input, value) {
        if (!input) return;
        const valueSetter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value')?.set;
        if (valueSetter) {
            valueSetter.call(input, value);
        } else {
            input.value = value;
        }
        input.dispatchEvent(new Event('input', { bubbles: true }));
        input.dispatchEvent(new Event('change', { bubbles: true }));
    }

    function ensureSsoStyles() {
        if (typeof document === 'undefined' || document.getElementById('mse-sso-styles')) return;
        const style = document.createElement('style');
        style.id = 'mse-sso-styles';
        style.textContent = `
.mse-sso-retry-btn {
  display: inline-block;
  margin-top: 16px;
  padding: 10px 18px;
  background: #007bff;
  color: #ffffff;
  text-decoration: none;
  border-radius: 6px;
  font-weight: 500;
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
  font-size: 14px;
  text-align: center;
  cursor: pointer;
  transition: background 0.15s;
}
.mse-sso-retry-btn:hover {
  background: #0056b3;
}
#mse-remember-container {
  margin: 12px 0 16px 0;
  font-family: "Segoe UI", "Segoe WP", Tahoma, Arial, sans-serif;
  font-size: 13px;
  font-weight: 400;
  color: #262626;
}
.mse-remember-label {
  display: flex;
  align-items: center;
  cursor: pointer;
  user-select: none;
  gap: 8px;
}
.mse-remember-checkbox {
  cursor: pointer;
  width: 15px;
  height: 15px;
  accent-color: #0067b8;
  margin: 0;
}
.mse-sso-warn {
  display: none;
  align-items: flex-start;
  gap: 10px;
  background: #fffbeb;
  border: 1px solid #fcd34d;
  border-radius: 7px;
  padding: 10px 12px;
  margin-top: 8px;
  margin-bottom: 12px;
  font-size: 12px;
  line-height: 1.4;
  color: #78350f;
  text-align: left;
}
.mse-sso-warn.is-visible {
  display: flex;
}
.mse-sso-icon {
  width: 24px;
  height: 24px;
  border-radius: 6px;
  background: #fef3c7;
  border: 1px solid #fde68a;
  color: #b45309;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  margin-top: 1px;
}
.mse-sso-head {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-bottom: 4px;
}
.mse-sso-badge {
  background: #dc2626;
  color: #ffffff;
  font-size: 10px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.4px;
  padding: 1.5px 6px;
  border-radius: 4px;
}
.mse-sso-main {
  color: #92400e;
  margin-bottom: 4px;
}
.mse-sso-main b {
  color: #b91c1c;
  font-weight: 600;
}
.mse-sso-sub {
  font-size: 11px;
  color: #92400e;
  opacity: 0.8;
  line-height: 1.35;
}
.mse-sso-notice {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  background: #fef2f2;
  border: 1px solid #fecaca;
  border-radius: 7px;
  padding: 10px 12px;
  margin-bottom: 15px;
  font-size: 12px;
  line-height: 1.4;
  color: #991b1b;
  text-align: left;
  font-family: "Segoe UI", "Segoe WP", Tahoma, Arial, sans-serif;
}
.mse-sso-icon-danger {
  width: 24px;
  height: 24px;
  border-radius: 6px;
  background: #fee2e2;
  border: 1px solid #fca5a5;
  color: #dc2626;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  margin-top: 1px;
}
.mse-sso-notice-body {
  flex-grow: 1;
}
#mse-remember-container,
.mse-sso-warn,
.mse-sso-notice {
  max-width: 100%;
  box-sizing: border-box;
}
@media (max-width: 520px) {
  html,
  body,
  #fullPage,
  #brandingWrapper,
  #contentWrapper,
  #content,
  #header,
  #workArea,
  #loginArea,
  #loginForm,
  #formsAuthenticationArea,
  #userNameArea,
  #passwordArea,
  #kmsiArea,
  #submissionArea,
  #footer,
  .groupMargin,
  #userNameInput,
  #passwordInput,
  #submitButton {
    width: 100% !important;
    min-width: 0 !important;
    max-width: 100% !important;
    box-sizing: border-box !important;
  }
  #content {
    padding-left: 16px !important;
    padding-right: 16px !important;
  }
  #header img,
  #branding img {
    max-width: 100% !important;
    height: auto !important;
  }
  .mse-remember-checkbox {
    width: 17px;
    height: 17px;
    flex-shrink: 0;
  }
  .mse-remember-label {
    line-height: 1.35;
  }
}
`;
        (document.head || document.documentElement).appendChild(style);
    }

    function getSsoSvgIcon(name, size = 14) {
        if (typeof window !== 'undefined' && typeof window.getSvgIcon === 'function') {
            return window.getSvgIcon(name, { size, strokeWidth: 2 });
        }
        return '';
    }

    function showCircuitBreakerNotice() {
        const noticeId = 'mse-circuit-breaker-notice';
        if (document.getElementById(noticeId)) return;
        ensureSsoStyles();
        const notice = document.createElement('div');
        notice.id = noticeId;
        notice.className = 'mse-sso-notice';
        notice.innerHTML = `
            <span class="mse-sso-icon-danger">
                ${getSsoSvgIcon('ban', 14)}
            </span>
            <div class="mse-sso-notice-body">
                <strong>Автовход MSE отключен:</strong> сервер отклонил пароль. Введите актуальный пароль вручную.
            </div>
        `;
        const target = document.querySelector('#errorText') || loginForm;
        if (target?.parentNode) {
            target.parentNode.insertBefore(notice, target);
        }
    }

    // Шаг 1: Проверка ошибок сервера, TTL сейфа и межвкладочного предохранителя (Single-Attempt Circuit Breaker)
    const hasError = Boolean(document.querySelector('#errorText')?.textContent?.trim());

    const {
        mse_sso_vault: rawVault,
        mse_manual_logout_once = false,
        mse_sso_tried = false
    } = await chrome.storage.local.get([
        'mse_sso_vault',
        'mse_manual_logout_once',
        'mse_sso_tried'
    ]);

    let mse_sso_vault = rawVault || null;
    if (mse_sso_vault && isVaultExpired(mse_sso_vault)) {
        await chrome.storage.local.remove('mse_sso_vault');
        mse_sso_vault = null;
    }

    const isSubFrame = window.self !== window.top;
    const wasTried = Boolean(mse_sso_tried);
    const triedInFrame = Boolean(mse_sso_tried && typeof mse_sso_tried === 'object' && mse_sso_tried.inFrame);

    if (hasError || (wasTried && !triedInFrame)) {
        await chrome.storage.local.remove('mse_sso_tried');
        if (mse_sso_vault) {
            await chrome.storage.local.remove('mse_sso_vault');
            if (!isSubFrame) {
                showCircuitBreakerNotice();
            }
        }
        if (!isSubFrame) {
            mountRememberMeUI(false);
        }
        return;
    }

    if (wasTried && triedInFrame) {
        if (isSubFrame) {
            return;
        }
        // Если фоновый iframe оборвался по таймауту или dFPI без ошибки #errorText от ADFS,
        // сохраняем сейф и даём верхнему окну одну чистую попытку входа
        await chrome.storage.local.remove('mse_sso_tried');
    }

    // Если пользователь ранее сам нажал «Выйти» — один раз сбрасываем флаг и пропускаем автологин
    if (mse_manual_logout_once) {
        await chrome.storage.local.remove(['mse_manual_logout_once', 'mse_sso_tried']);
        if (!isSubFrame) {
            mountRememberMeUI(Boolean(mse_sso_vault));
        }
        return;
    }

    async function tryAutoLoginFromVault(vault) {
        await chrome.storage.local.set({
            mse_sso_tried: {
                at: Date.now(),
                inFrame: isSubFrame
            }
        });
        try {
            const credentials = await decryptCredentials(vault);
            if (!credentials?.username || !credentials?.password) {
                throw new Error('Поврежденные, просроченные или неполные учетные данные в хранилище');
            }
            setInputValue(usernameInput, credentials.username);
            setInputValue(passwordInput, credentials.password);
            if (submitButton) {
                submitButton.click();
            } else {
                HTMLFormElement.prototype.submit.call(loginForm);
            }
            return true;
        } catch (err) {
            console.warn('[MSE SSO Autologin] Ошибка расшифровки хранилища:', err);
            await chrome.storage.local.remove(['mse_sso_vault', 'mse_sso_tried']);
            return false;
        }
    }

    // Шаг 2: Автоматический вход при наличии сохраненного сейфа
    if (mse_sso_vault && await tryAutoLoginFromVault(mse_sso_vault)) {
        return;
    }

    function insertRememberMeContainer(container) {
        const passwordContainer = passwordInput.closest('.fieldMargin') || passwordInput.parentNode;
        if (submitButton?.parentNode) {
            submitButton.parentNode.insertBefore(container, submitButton);
        } else if (passwordContainer?.parentNode) {
            passwordContainer.parentNode.insertBefore(container, passwordContainer.nextSibling);
        } else {
            loginForm.appendChild(container);
        }
    }

    function createVaultSaver(checkbox) {
        async function saveOnSubmit() {
            await chrome.storage.local.remove('mse_sso_tried');
            if (!checkbox.checked) {
                await chrome.storage.local.remove('mse_sso_vault');
                return null;
            }
            const username = usernameInput.value?.trim();
            const password = passwordInput.value;
            if (!username || !password) return null;

            try {
                const vault = await encryptCredentials(username, password);
                await chrome.storage.local.set({ mse_sso_vault: vault });
                await chrome.storage.local.remove('mse_manual_logout_once');
                return vault;
            } catch (err) {
                console.error('[MSE SSO Autologin] Ошибка сохранения сейфа:', err);
                return null;
            }
        }

        return {
            clearVault: () => chrome.storage.local.remove(['mse_sso_vault', 'mse_sso_tried']),
            saveOnSubmit
        };
    }

    function bindRememberFormSubmit(vaultSaver) {
        let isSaving = false;
        let isSubmitting = false;
        let didNativeSubmit = false;

        loginForm.addEventListener('submit', () => {
            if (isSubmitting) {
                didNativeSubmit = true;
            }
        });

        const handleSubmitIntercept = async (event) => {
            if (isSubmitting) return;
            if ((event.type === 'keydown' || event.type === 'keypress') && event.key !== 'Enter' && event.keyCode !== 13) {
                return;
            }

            const username = usernameInput.value?.trim();
            const password = passwordInput.value;
            if (!username || !password) return;

            event.preventDefault();
            event.stopImmediatePropagation();

            if (isSaving) return;
            isSaving = true;

            try {
                await vaultSaver.saveOnSubmit();
            } finally {
                isSaving = false;
            }

            isSubmitting = true;
            didNativeSubmit = false;

            if (submitButton) {
                submitButton.click();
            } else {
                didNativeSubmit = true;
                HTMLFormElement.prototype.submit.call(loginForm);
            }

            // Fallback через 200 мс на случай, если click на span не инициировал submit формы
            setTimeout(() => {
                if (didNativeSubmit) return;
                try {
                    HTMLFormElement.prototype.submit.call(loginForm);
                } catch { }
            }, 200);

            setTimeout(() => {
                isSubmitting = false;
            }, 3000);
        };

        submitButton?.addEventListener('click', handleSubmitIntercept, true);
        passwordInput.addEventListener('keydown', handleSubmitIntercept, true);
        passwordInput.addEventListener('keypress', handleSubmitIntercept, true);
        usernameInput.addEventListener('keydown', (event) => {
            if ((event.key === 'Enter' || event.keyCode === 13) && passwordInput.value) {
                handleSubmitIntercept(event);
            }
        }, true);
        loginForm.addEventListener('submit', handleSubmitIntercept, true);
    }

    // Шаг 3: Монтирование UI чекбокса «Запомнить меня» в основном окне
    function mountRememberMeUI(isVaultSaved) {
        if (document.getElementById('mse-remember-container')) return;
        ensureSsoStyles();

        const container = document.createElement('div');
        container.id = 'mse-remember-container';
        container.innerHTML = `
            <label class="mse-remember-label">
                <input type="checkbox" id="mse-remember-checkbox" class="mse-remember-checkbox" ${isVaultSaved ? 'checked' : ''}>
                <span>Запомнить меня (бесконечная сессия)</span>
            </label>
            <div class="mse-sso-warn${isVaultSaved ? ' is-visible' : ''}" id="mse-remember-warning">
                <span class="mse-sso-icon">
                    ${getSsoSvgIcon('lock', 14)}
                </span>
                <div>
                    <div class="mse-sso-head">
                        <span class="mse-sso-badge">Только личный ПК</span>
                    </div>
                    <div class="mse-sso-main">
                        <b>Не включайте в компьютерных классах и на чужих устройствах</b> — иначе следующий человек войдёт в ваш аккаунт.
                    </div>
                    <div class="mse-sso-sub">
                        Данные хранятся локально в изолированном хранилище браузера (защищены от других сайтов, но НЕ защищены при доступе к ПК — используйте только на личном устройстве). Сейф сбрасывается при ошибке входа и через 90 дней.
                    </div>
                </div>
            </div>
        `;

        insertRememberMeContainer(container);

        const checkbox = container.querySelector('#mse-remember-checkbox');
        const warning = container.querySelector('#mse-remember-warning');
        const vaultSaver = createVaultSaver(checkbox);

        checkbox.addEventListener('change', () => {
            warning.classList.toggle('is-visible', checkbox.checked);
            if (!checkbox.checked) {
                vaultSaver.clearVault();
            }
        });

        bindRememberFormSubmit(vaultSaver);
    }

    if (window.self === window.top) {
        mountRememberMeUI(Boolean(mse_sso_vault));
    }
})();
