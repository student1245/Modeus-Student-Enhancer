/**
 * Modeus Student Enhancer (MSE) — Набор автоматизированных тестов
 * Шаг 1: Архитектурные контракты, безопасность Manifest V3 и детектор мёртвого кода/CSS
 *
 * Раннер: node:test и node:assert/strict
 * Команда для запуска: node --test tools-src/*.test.js
 */

const { describe, test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const {
    ROOT_DIR,
    readProjectFile,
    parseJsonFile: rawParseJsonFile,
    stripComments
} = require('./test-helpers.js');

// --- Вспомогательные функции (Clean Code) ---

function parseJsonFile(relPath) {
    try {
        return rawParseJsonFile(relPath);
    } catch (err) {
        assert.fail(err.message);
    }
}

function getJsFilesFromDir(dirRelPath) {
    const fullDir = path.join(ROOT_DIR, dirRelPath);
    if (!fs.existsSync(fullDir)) return [];
    return fs.readdirSync(fullDir)
        .filter(f => f.endsWith('.js'))
        .map(f => path.join(dirRelPath, f).replace(/\\/g, '/'));
}

function extractCssClasses(cssContent) {
    const cleanCss = stripComments(cssContent);
    const matches = cleanCss.match(/(?<![\w\d])\.([a-zA-Z_-][a-zA-Z0-9_-]*)/g) || [];
    return Array.from(new Set(matches.map(m => m.slice(1))));
}

function extractCssIds(cssContent) {
    const cleanCss = stripComments(cssContent)
        // Срезаем значения CSS-деклараций (включая hex-цвета), сохраняя вложенные селекторы
        .replace(/[a-z-]+\s*:\s*[^;{}]+;/gi, '');
    const hexColorRegex = /^[0-9a-f]{3}([0-9a-f]{3}([0-9a-f]{2})?)?$/i;
    const matches = cleanCss.match(/#([a-zA-Z_-][a-zA-Z0-9_-]*)/g) || [];
    return Array.from(new Set(
        matches
            .map(m => m.slice(1))
            .filter(id => !hexColorRegex.test(id))
    ));
}

// --- Наборы тестов ---

describe('Шаг 1: Архитектурные контракты, Manifest V3 и детектор мёртвого кода', () => {

    test('Тест 1: Валидность manifest.json, баз данных и синтаксиса JS', () => {
        // 1. Проверка JSON файлов
        const manifest = parseJsonFile('manifest.json');
        const buildings = parseJsonFile('buildings.json');
        const reviews = parseJsonFile('teacher_reviews.json');
        const rules = parseJsonFile('data/rules.json');
        const survey = parseJsonFile('data/survey.json');

        assert.ok(manifest && typeof manifest === 'object', 'manifest.json должен быть объектом');
        assert.ok(buildings && typeof buildings === 'object', 'buildings.json должен быть объектом');
        assert.ok(reviews && typeof reviews === 'object', 'teacher_reviews.json должен быть объектом');
        assert.ok(Array.isArray(rules), 'data/rules.json должен быть массивом правил');
        assert.ok(survey && typeof survey === 'object', 'data/survey.json должен быть объектом');

        // 2. Проверка физического существования файлов из manifest.json
        const referencedFiles = [];

        if (manifest.icons) {
            Object.values(manifest.icons).forEach(iconPath => referencedFiles.push(iconPath));
        }
        if (manifest.action?.default_popup) {
            referencedFiles.push(manifest.action.default_popup);
        }
        if (manifest.background?.service_worker) {
            referencedFiles.push(manifest.background.service_worker);
        }
        if (Array.isArray(manifest.background?.scripts)) {
            referencedFiles.push(...manifest.background.scripts);
        }
        if (Array.isArray(manifest.content_scripts)) {
            manifest.content_scripts.forEach(cs => {
                if (cs.js) referencedFiles.push(...cs.js);
                if (cs.css) referencedFiles.push(...cs.css);
            });
        }
        if (Array.isArray(manifest.declarative_net_request?.rule_resources)) {
            manifest.declarative_net_request.rule_resources.forEach(res => {
                if (res.path) referencedFiles.push(res.path);
            });
        }
        if (Array.isArray(manifest.web_accessible_resources)) {
            manifest.web_accessible_resources.forEach(war => {
                if (war.resources) referencedFiles.push(...war.resources);
            });
        }

        referencedFiles.forEach(fileRel => {
            const abs = path.join(ROOT_DIR, fileRel);
            assert.ok(fs.existsSync(abs), `Файл '${fileRel}', указанный в manifest.json, отсутствует на диске: ${abs}`);
        });

        // 3. Проверка синтаксиса JS файлов через vm.Script
        const jsFilesToCheck = [
            ...getJsFilesFromDir('src'),
            ...getJsFilesFromDir('popup'),
            ...getJsFilesFromDir('tools-src')
        ];

        jsFilesToCheck.forEach(fileRel => {
            const code = readProjectFile(fileRel);
            try {
                new vm.Script(code, { filename: fileRel });
            } catch (syntaxError) {
                assert.fail(`Синтаксическая ошибка в ${fileRel}: ${syntaxError.message}`);
            }
        });
    });

    test('Тест 2: Изоляция миров Chromium (Isolated World vs Main World, Раздел 1.2)', () => {
        const mainWorldScripts = ['src/injected.js', 'src/pe-module.js', 'src/icons.js', 'src/shared-utils.js'];
        const manifest = parseJsonFile('manifest.json');
        const modeusIsolatedScripts = manifest.content_scripts?.find(cs => cs.js?.includes('src/content.js'))?.js || [];

        mainWorldScripts.forEach(scriptPath => {
            assert.strictEqual(
                modeusIsolatedScripts.includes(scriptPath),
                false,
                `Скрипт Main World ${scriptPath} не должен дублироваться в content_scripts с src/content.js`
            );
            const cleanCode = stripComments(readProjectFile(scriptPath));

            assert.strictEqual(
                cleanCode.includes('chrome.storage'),
                false,
                `Скрипт Main World ${scriptPath} не должен обращаться к chrome.storage API`
            );
            assert.strictEqual(
                cleanCode.includes('chrome.tabs'),
                false,
                `Скрипт Main World ${scriptPath} не должен обращаться к chrome.tabs API`
            );
            assert.strictEqual(
                cleanCode.includes('chrome.declarativeNetRequest'),
                false,
                `Скрипт Main World ${scriptPath} не должен обращаться к chrome.declarativeNetRequest API`
            );
        });

        // Ключ сейфа mse_sso_vault должен быть изолирован в content.js и sso-autologin.js
        const injectedClean = stripComments(readProjectFile('src/injected.js'));
        const peModuleClean = stripComments(readProjectFile('src/pe-module.js'));

        assert.strictEqual(
            injectedClean.includes('mse_sso_vault'),
            false,
            'Секретный ключ mse_sso_vault не должен фигурировать в src/injected.js'
        );
        assert.strictEqual(
            peModuleClean.includes('mse_sso_vault'),
            false,
            'Секретный ключ mse_sso_vault не должен фигурировать в src/pe-module.js'
        );
    });

    test('Тест 3: Инвариант безопасности сетевых правил data/rules.json (ADR-001 / ADR-005)', () => {
        const rules = parseJsonFile('data/rules.json');
        assert.ok(rules.length > 0, 'data/rules.json не должен быть пустым');

        const allowedDomains = ['||fs.utmn.ru', '||auth.modeus.org'];
        const allowedInitiatorDomains = ['utmn.modeus.org', 'auth.modeus.org', 'fs.utmn.ru'];

        rules.forEach(rule => {
            const types = rule.condition?.resourceTypes || [];

            assert.deepStrictEqual(
                types,
                ['sub_frame'],
                `Правило #${rule.id}: resourceTypes должен быть строго ['sub_frame'], получено ${JSON.stringify(types)}`
            );

            assert.strictEqual(
                types.includes('main_frame'),
                false,
                `КРИТИЧЕСКАЯ УЯЗВИМОСТЬ: Правило #${rule.id} модифицирует заголовки main_frame!`
            );

            const filter = rule.condition?.urlFilter;
            assert.ok(
                allowedDomains.includes(filter),
                `Правило #${rule.id}: целевой домен ${filter} не входит в список разрешенных: ${allowedDomains.join(', ')}`
            );

            const initiators = rule.condition?.initiatorDomains;
            assert.ok(
                Array.isArray(initiators) && initiators.length > 0,
                `КРИТИЧЕСКАЯ УЯЗВИМОСТЬ: Правило #${rule.id} обязано ограничивать initiatorDomains для защиты от clickjacking`
            );
            initiators.forEach(domain => {
                assert.ok(
                    allowedInitiatorDomains.includes(domain),
                    `Правило #${rule.id}: недопустимый initiatorDomain '${domain}'. Разрешены: ${allowedInitiatorDomains.join(', ')}`
                );
            });
        });
    });

    test('Тест 4: Контракт синхронного DOM-моста <meta> (ADR-002) и публичного Console API (Раздел 4.2)', () => {
        const contentJs = readProjectFile('src/content.js');
        const injectedJs = readProjectFile('src/injected.js');

        // 1. Проверка совпадения DOM-метатегов
        const expectedMetas = [
            'modeus-buildings-map',
            'modeus-teacher-reviews',
            'modeus-survey-config',
            'modeus-sso-autologin',
            'modeus-enhancer-version'
        ];

        expectedMetas.forEach(metaName => {
            assert.ok(
                contentJs.includes(metaName),
                `src/content.js должен монтировать метатег '${metaName}'`
            );
            assert.ok(
                injectedJs.includes(metaName),
                `src/injected.js должен считывать метатег '${metaName}'`
            );
        });

        // 2. Проверка публичного консольного API в src/injected.js
        const documentedCommands = [
            'MSE_enableDebug',
            'MSE_disableDebug',
            'MSE_status',
            'MSE_checkUpdates',
            'MSE_testUpdate',
            'MSE_simulateUpdate',
            'MSE_resetUpdates',
            'MSE_clearUpdateCache',
            'MSE_checkSurvey',
            'MSE_simulateSurvey',
            'MSE_getEngagementStats',
            'MSE_getSurveyConfig',
            'MSE_setSurveyConfig',
            'MSE_clearSurveyCache',
            'MSE_showToast'
        ];

        documentedCommands.forEach(cmd => {
            assert.ok(
                injectedJs.includes(`window.${cmd}`),
                `Команда '${cmd}', задокументированная в docs/architecture.md, не экспортируется в window в src/injected.js`
            );
        });
    });

    test('Тест 5: Умный детектор мёртвого CSS (с учётом нативных классов платформы Modeus)', () => {
        const peCss = readProjectFile('styles/pe-styles.css');
        const mainCss = readProjectFile('styles/styles.css');

        const peClasses = extractCssClasses(peCss);
        const mainClasses = extractCssClasses(mainCss);
        const peIds = extractCssIds(peCss);
        const mainIds = extractCssIds(mainCss);

        const runtimeSources = [
            'src/injected.js',
            'src/pe-module.js',
            'src/shared-utils.js',
            'src/content.js',
            'src/keeper-early.js',
            'src/sso-autologin.js',
            'src/icons.js',
            'popup/popup.js',
            'popup/popup.html'
        ].map(readProjectFile).map(stripComments).join('\n');

        const allowedDynamicToastClasses = [
            'mse-toast-success',
            'mse-toast-error',
            'mse-toast-warning',
            'mse-toast-info'
        ];

        const isNativeOrDynamic = (cls) => {
            // Нативные классы Angular/FullCalendar/Bootstrap/PrimeNG платформы Modeus
            if (cls.startsWith('fc-') ||
                cls.startsWith('ngb-') ||
                cls.startsWith('p-') ||
                cls.startsWith('ui-') ||
                cls.startsWith('event-card-') ||
                cls.startsWith('location-info') ||
                cls.startsWith('teachers-list') ||
                cls.startsWith('main-calendar-form') ||
                cls.startsWith('main-content') ||
                cls.startsWith('container-fluid') ||
                cls.startsWith('calendar-') ||
                cls.startsWith('search-wrap') ||
                cls.startsWith('search-field') ||
                cls.startsWith('search-highlight') ||
                cls.startsWith('mds-') ||
                cls === 'present' ||
                cls === 'text-muted' ||
                cls === 'fieldMargin' ||
                cls === 'card' ||
                cls === 'error-container' ||
                cls === 'content' ||
                cls === 'fix-width-select' ||
                cls === 'pl-0' ||
                cls === 'title' ||
                cls === 'd-inline-block' ||
                cls.startsWith('location') ||
                cls === 'form-container' ||
                cls.startsWith('menu') ||
                cls.startsWith('user-') ||
                cls === 'contacts' ||
                cls === 'avatar') {
                return true;
            }
            // Разрешаем только конкретный список динамических модификаторов тостов при наличии префикса в рантайме
            if (allowedDynamicToastClasses.includes(cls)) {
                return runtimeSources.includes('mse-toast-');
            }
            return false;
        };

        const deadInPe = peClasses.filter(cls => !isNativeOrDynamic(cls) && !runtimeSources.includes(cls));
        const deadInMain = mainClasses.filter(cls => !isNativeOrDynamic(cls) && !runtimeSources.includes(cls));
        const deadIdsInPe = peIds.filter(id => !runtimeSources.includes(id));
        const deadIdsInMain = mainIds.filter(id => !runtimeSources.includes(id));

        assert.deepStrictEqual(
            deadInPe,
            [],
            `Обнаружены мёртвые CSS-классы в styles/pe-styles.css: ${deadInPe.join(', ')}`
        );
        assert.deepStrictEqual(
            deadInMain,
            [],
            `Обнаружены мёртвые CSS-классы в styles/styles.css: ${deadInMain.join(', ')}`
        );
        assert.deepStrictEqual(
            deadIdsInPe,
            [],
            `Обнаружены неиспользуемые #id-селекторы в styles/pe-styles.css: ${deadIdsInPe.join(', ')}`
        );
        assert.deepStrictEqual(
            deadIdsInMain,
            [],
            `Обнаружены неиспользуемые #id-селекторы в styles/styles.css: ${deadIdsInMain.join(', ')}`
        );
    });

    test('Тест 6: Детектор неиспользуемых функций в src/*.js и проверка verify-icons.js', () => {
        // 1. Проверка неиспользуемых именованных функций
        const srcFiles = ['src/injected.js', 'src/pe-module.js', 'src/shared-utils.js', 'src/content.js', 'src/keeper-early.js', 'src/sso-autologin.js', 'src/icons.js', 'src/background.js'];

        srcFiles.forEach(fileRel => {
            const cleanCode = stripComments(readProjectFile(fileRel));
            const fnRegex = /\b(?:function\s+([a-zA-Z0-9_$]+)\s*\(|(?:const|let|var)\s+([a-zA-Z0-9_$]+)\s*=\s*(?:async\s*)?(?:\([^)]*\)|[a-zA-Z0-9_$]+)\s*=>|(?:const|let|var)\s+([a-zA-Z0-9_$]+)\s*=\s*(?:async\s*)?function\b)/g;

            let match;
            const declaredFns = [];
            while ((match = fnRegex.exec(cleanCode)) !== null) {
                const fnName = match[1] || match[2] || match[3];
                // Игнорируем стандартные/служебные имена
                if (fnName && !['resolve', 'reject', 'init'].includes(fnName)) {
                    declaredFns.push(fnName);
                }
            }

            const deadFns = [];
            declaredFns.forEach(fn => {
                const occurrences = (cleanCode.match(new RegExp(`\\b${fn}\\b`, 'g')) || []).length;
                if (occurrences === 1) {
                    deadFns.push(fn);
                }
            });

            assert.deepStrictEqual(
                deadFns,
                [],
                `Обнаружены объявленные, но нигде не вызываемые функции в ${fileRel}: ${deadFns.join(', ')}`
            );
        });

        // 2. Интеграция verify-icons.js
        const iconsScriptPath = path.join(ROOT_DIR, 'tools-src', 'verify-icons.js');
        assert.ok(fs.existsSync(iconsScriptPath), 'tools-src/verify-icons.js должен существовать');
        // Запуск через require гарантирует прохождение всех ассертов синхронизации 23 иконок и Zero-Raw-SVG
        require(iconsScriptPath);

        // 3. Проверка отсутствия системных UI-эмодзи
        const forbiddenEmojis = ['🥊', '⚡', '💬', '✅', '⚠️', '📍', '🎓', '🤔', '⏳', '⭐'];
        srcFiles.forEach(fileRel => {
            const cleanCode = stripComments(readProjectFile(fileRel));
            forbiddenEmojis.forEach(emoji => {
                assert.strictEqual(
                    cleanCode.includes(emoji),
                    false,
                    `В ${fileRel} обнаружен системный UI-эмодзи '${emoji}'. Замените на векторную иконку из icons.js.`
                );
            });
        });
    });

    test('Тест 7: Контракт единого кросс-браузерного manifest.json и data/rules.json', () => {
        const manifest = parseJsonFile('manifest.json');
        assert.strictEqual(
            fs.existsSync(path.join(ROOT_DIR, 'tools-src', 'build-firefox.js')),
            false,
            'Отдельный генератор build-firefox.js не должен существовать при едином manifest.json'
        );

        const gecko = manifest.browser_specific_settings?.gecko;
        assert.ok(gecko && typeof gecko === 'object', 'В едином manifest.json должен присутствовать browser_specific_settings.gecko');
        assert.ok(typeof gecko.id === 'string' && gecko.id.includes('@'), 'gecko.id должен быть валидным ID расширения');
        assert.ok(parseFloat(gecko.strict_min_version) >= 140.0, 'gecko.strict_min_version должен быть >= 140.0 для поддержки data_collection_permissions');
        const geckoAndroid = manifest.browser_specific_settings?.gecko_android;
        assert.ok(
            geckoAndroid && parseFloat(geckoAndroid.strict_min_version) >= 142.0,
            'gecko_android.strict_min_version должен быть >= 142.0 для исключения предупреждений web-ext lint по data_collection_permissions'
        );
        assert.deepStrictEqual(
            gecko.data_collection_permissions?.required,
            ['none'],
            'data_collection_permissions.required должен быть ["none"]'
        );
        assert.ok(
            Array.isArray(gecko.data_collection_permissions?.optional) &&
            gecko.data_collection_permissions.optional.includes('technicalAndInteraction'),
            'data_collection_permissions.optional должен содержать technicalAndInteraction для статистики опросов'
        );

        assert.ok(
            manifest.permissions.includes('declarativeNetRequestWithHostAccess'),
            'Единый manifest.json должен использовать кросс-браузерный declarativeNetRequestWithHostAccess'
        );
        assert.strictEqual(
            manifest.permissions.includes('declarativeNetRequest'),
            false,
            'В manifest.json не должно оставаться старого declarativeNetRequest'
        );
        assert.strictEqual(
            manifest.background?.service_worker,
            'src/background.js',
            'Корневой manifest.json должен подключать background.service_worker для Chromium'
        );
        assert.strictEqual(
            manifest.background?.scripts,
            undefined,
            'Корневой manifest.json не должен содержать background.scripts, чтобы Chromium не показывал предупреждение в разделе Ошибки (scripts подставляется при сборке AMO)'
        );
        assert.ok(
            fs.existsSync(path.join(ROOT_DIR, 'src', 'background.js')),
            'Файл src/background.js должен существовать на диске'
        );

        const rules = parseJsonFile('data/rules.json');
        rules.forEach(rule => {
            const removedHeaders = (rule.action?.responseHeaders || []).map(h => h.header);
            assert.ok(
                removedHeaders.includes('x-frame-options') && removedHeaders.includes('content-security-policy'),
                `Правило #${rule.id} (${rule.condition?.urlFilter}) должно снимать и x-frame-options, и content-security-policy для sub_frame`
            );
        });
    });

    test('Тест 8: Контракт CI/релиза (единый ZIP + AMO) и документации Privacy/AMO', () => {
        const releaseYml = readProjectFile('.github/workflows/release.yml');
        assert.ok(
            releaseYml.includes('Modeus-Student-Enhancer-${{ github.ref_name }}.zip'),
            'release.yml должен собирать привычный единый архив Modeus-Student-Enhancer-<tag>.zip для Chromium-браузеров'
        );
        assert.strictEqual(
            releaseYml.includes('-chrome.zip') || releaseYml.includes('-firefox.zip'),
            false,
            'release.yml не должен дробить релизные активы на -chrome.zip и -firefox.zip'
        );
        assert.ok(
            releaseYml.includes('web-ext sign') && releaseYml.includes('--channel=listed'),
            'release.yml должен содержать шаг автоматической отправки в AMO через web-ext sign --channel=listed'
        );
        assert.ok(
            releaseYml.includes('!github.event.release.prerelease') && releaseYml.includes("!contains(github.ref_name, '-')"),
            'release.yml не должен отправлять pre-release/бета-теги в публичный каталог AMO'
        );
        assert.ok(
            releaseYml.includes('workflow_dispatch') && releaseYml.includes('web-ext lint'),
            'release.yml должен поддерживать тестовый прогон workflow_dispatch с проверкой web-ext lint'
        );
        assert.ok(
            releaseYml.indexOf('Upload Release Asset') !== -1 &&
            releaseYml.indexOf('Submit Firefox Build to AMO') !== -1 &&
            releaseYml.indexOf('Upload Release Asset') < releaseYml.indexOf('Submit Firefox Build to AMO'),
            'release.yml должен загружать Chromium ZIP в GitHub Releases до шага отправки в AMO'
        );
        assert.ok(
            releaseYml.includes('delete chromium.browser_specific_settings') && releaseYml.includes('firefox.background'),
            'release.yml должен адаптировать background и поля манифеста отдельно для Chromium-архива и AMO-пакета'
        );
        assert.strictEqual(
            releaseYml.includes('data/survey.json'),
            false,
            'Черновик data/survey.json не должен попадать в релизный allowlist'
        );

        const ciYml = readProjectFile('.github/workflows/ci.yml');
        assert.ok(
            ciYml.includes('web-ext lint') && ciYml.includes('m.background = { scripts:'),
            'ci.yml должен прогонять web-ext lint с AMO-совместимой подменой background.scripts'
        );

        const privacyMd = readProjectFile('PRIVACY.md');
        assert.ok(
            privacyMd.includes('data_collection_permissions') &&
            privacyMd.includes('technicalAndInteraction') &&
            privacyMd.includes('declarativeNetRequestWithHostAccess'),
            'PRIVACY.md должен документировать data_collection_permissions, technicalAndInteraction и declarativeNetRequestWithHostAccess'
        );

        const manifest = parseJsonFile('manifest.json');
        assert.ok(
            /^\d+\.\d+\.\d+$/.test(manifest.version),
            `Версия в manifest.json должна соответствовать SemVer (получено: ${manifest.version})`
        );
    });

});
