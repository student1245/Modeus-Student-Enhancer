// Общие утилиты уровня Main World и изолированных контент-скриптов (без зависимостей сборки)
(function (global) {
    'use strict';

    const PE_SCHEDULE_DAYS = 21;
    const API_CALENDAR_SEARCH_URL = 'https://utmn.modeus.org/schedule-calendar-v2/api/calendar/events/search?tz=Asia/Tyumen';
    const WEEKDAY_RU_BY_JS_DAY = { 1: 'ПН', 2: 'ВТ', 3: 'СР', 4: 'ЧТ', 5: 'ПТ', 6: 'СБ' };

    const REVIEW_TEXT_MIN_LENGTH = 25;
    const REVIEW_TEXT_MAX_LENGTH = 500;
    const REVIEW_DISCIPLINE_MAX_LENGTH = 120;
    const REVIEW_COOLDOWN_MS = 60 * 1000;
    const REVIEW_TEACHER_COOLDOWN_MS = 6 * 60 * 60 * 1000;
    const REVIEW_POW_PREFIX = '000';
    const REVIEW_POW_MAX_ATTEMPTS = 120000;
    const REVIEW_ALLOWED_SENTIMENTS = ['pos', 'mix', 'neg'];
    const REVIEW_QUICK_TAGS = [
        'Хорошо объясняет',
        'Автомат возможен',
        'Строго с посещаемостью',
        'Сложная сдача / защита',
        'Можно доработать баллы',
        'Лояльное отношение'
    ];
    const STORAGE_KEY_REVIEW_LAST_SENT_AT = 'mse_review_last_sent_at';
    const STORAGE_KEY_REVIEWED_TEACHERS = 'mse_reviewed_teachers';

    /**
     * Экранирует HTML-спецсимволы для защиты от XSS при вставке строк в шаблоны.
     * @param {*} str
     * @returns {string}
     */
    function escapeHtml(str) {
        if (str === null || str === undefined) return '';
        return String(str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#039;');
    }

    /**
     * Безопасно декодирует строку Base64 в UTF-8 без устаревших escape/unescape.
     * @param {string} base64
     * @returns {string}
     */
    function decodeBase64Utf8(base64) {
        try {
            const binary = atob(base64);
            const bytes = Uint8Array.from(binary, char => char.charCodeAt(0));
            return new TextDecoder('utf-8').decode(bytes);
        } catch {
            try {
                const padded = base64.padEnd(base64.length + (4 - base64.length % 4) % 4, '=');
                const binary = atob(padded);
                const bytes = Uint8Array.from(binary, char => char.charCodeAt(0));
                return new TextDecoder('utf-8').decode(bytes);
            } catch {
                return '';
            }
        }
    }

    /**
     * Безопасно декодирует payload JWT-токена.
     * @param {string} token
     * @param {Function} [onWarn]
     * @returns {Object}
     */
    function parseJwt(token, onWarn) {
        try {
            if (!token || typeof token !== 'string') return {};
            let payload = token.split('.')[1]?.replace(/-/g, '+').replace(/_/g, '/');
            if (!payload) return {};
            while (payload.length % 4) payload += '=';
            return JSON.parse(decodeBase64Utf8(payload));
        } catch (err) {
            if (typeof onWarn === 'function') {
                onWarn('Ошибка парсинга JWT:', err);
            }
            return {};
        }
    }

    /**
     * Проверяет включен ли runtime-режим отладки MSE.
     * @returns {boolean}
     */
    function isDebug() {
        try {
            return localStorage.getItem('mse_debug') === 'true' ||
                localStorage.getItem('mse_debug') === '1' ||
                (typeof window !== 'undefined' && window.__MSE_DEBUG__ === true);
        } catch {
            return typeof window !== 'undefined' && window.__MSE_DEBUG__ === true;
        }
    }

    /**
     * Безопасно считывает список друзей из localStorage без падения при поврежденном JSON.
     * @param {string} [storageKey='mse_friends_list']
     * @param {Function} [onError]
     * @returns {Array<{id: string, fullName: string}>}
     */
    function readFriendsList(storageKey = 'mse_friends_list', onError) {
        try {
            const parsed = JSON.parse(localStorage.getItem(storageKey) || '[]');
            return Array.isArray(parsed) ? parsed : [];
        } catch (err) {
            if (typeof onError === 'function') {
                onError(err);
            }
            return [];
        }
    }

    /**
     * Неблокирующий вывод пользовательского уведомления (без fallback на alert()).
     * @param {string} message
     * @param {string} [type='info']
     */
    function notifyUser(message, type = 'info') {
        const toastFn = (typeof window !== 'undefined')
            ? (typeof window.MSE_showToast === 'function'
                ? window.MSE_showToast
                : (typeof window.showToast === 'function' ? window.showToast : null))
            : null;
        if (toastFn) {
            toastFn(message, type);
            return;
        }
        const logMethod = type === 'error' ? 'error' : 'warn';
        if (typeof console !== 'undefined' && typeof console[logMethod] === 'function') {
            console[logMethod](`[MSE ${type}]`, message);
        }
    }

    /**
     * Группирует события расписания (кроме физкультуры) в структуру слотов { [день]: { [время]: string[] } }.
     * Возвращает чистые массивы названий дисциплин без HTML-разметки.
     * @param {Array<Object>} events
     * @returns {Object}
     */
    function buildBlockedScheduleSlots(events) {
        const blockedSlots = {};
        if (!Array.isArray(events)) return blockedSlots;

        events.forEach(calendarEvent => {
            if (!calendarEvent?.name || !calendarEvent?.startsAtLocal) return;
            if (calendarEvent.name.toLowerCase().includes('физическая культура')) return;

            const eventDate = new Date(calendarEvent.startsAtLocal);
            const day = WEEKDAY_RU_BY_JS_DAY[eventDate.getDay()];
            if (!day) return;

            const timePart = calendarEvent.startsAtLocal.split('T')[1];
            if (!timePart) return;
            let time = timePart.substring(0, 5);
            if (time.startsWith('0')) time = time.substring(1);

            if (!blockedSlots[day]) blockedSlots[day] = {};
            if (!blockedSlots[day][time]) blockedSlots[day][time] = [];
            if (!blockedSlots[day][time].includes(calendarEvent.name)) {
                blockedSlots[day][time].push(calendarEvent.name);
            }
        });

        return blockedSlots;
    }

    /**
     * Загружает занятые слоты расписания студента за ближайшие daysAhead дней.
     * @param {Object} params
     * @returns {Promise<Object>}
     */
    async function fetchBlockedScheduleSlots({
        token,
        personId,
        apiUrl = API_CALENDAR_SEARCH_URL,
        daysAhead = PE_SCHEDULE_DAYS,
        fetchFn = null
    }) {
        const activeFetch = fetchFn || (typeof window !== 'undefined' && window.fetch ? window.fetch.bind(window) : fetch);
        const now = new Date();
        const future = new Date(now.getTime() + daysAhead * 24 * 60 * 60 * 1000);

        const res = await activeFetch(apiUrl, {
            method: 'POST',
            headers: {
                'authorization': `Bearer ${token}`,
                'content-type': 'application/json'
            },
            body: JSON.stringify({
                size: 500,
                timeMin: now.toISOString(),
                timeMax: future.toISOString(),
                attendeePersonId: [personId]
            })
        });

        if (!res.ok) {
            throw new Error(`HTTP ${res.status}`);
        }
        const eventsData = await res.json();
        const events = eventsData._embedded?.events || [];
        return buildBlockedScheduleSlots(events);
    }

    /**
     * Нормализует кириллические ФИО и названия дисциплин (пробелы, ё/Ё -> е/Е, NFC).
     * @param {*} name
     * @returns {string}
     */
    function normalizeName(name) {
        if (name === null || name === undefined) return '';
        return String(name)
            .trim()
            .replace(/\s+/g, ' ')
            .replace(/ё/g, 'е')
            .replace(/Ё/g, 'Е')
            .normalize();
    }

    /**
     * Нормализует отображаемое ФИО (пробелы и NFC, с сохранением буквы ё).
     * @param {*} name
     * @returns {string}
     */
    function normalizeDisplayFio(name) {
        if (name === null || name === undefined) return '';
        return String(name).trim().replace(/\s+/g, ' ').normalize();
    }

    /**
     * Проверяет, соответствует ли строка формату ФИО преподавателя из Modeus (2–4 слова, без ссылок и цифр).
     * @param {*} fio
     * @returns {boolean}
     */
    function isValidTeacherFioFormat(fio) {
        const cleaned = normalizeDisplayFio(fio);
        if (cleaned.length < 5 || cleaned.length > 100) return false;
        const parts = cleaned.split(' ');
        if (parts.length < 2 || parts.length > 4) return false;
        const wordRe = /^[A-Za-zА-ЯЁа-яё]{2,}(?:-[A-Za-zА-ЯЁа-яё]{2,})?$/;
        const initialRe = /^[A-Za-zА-ЯЁ]\.(?:[A-Za-zА-ЯЁ]\.)?$/;
        if (!wordRe.test(parts[0])) return false;
        return parts.slice(1).every((part, idx) => (idx === 0 ? wordRe.test(part) : (wordRe.test(part) || initialRe.test(part))));
    }

    /**
     * Нормализует и проверяет данные формы анонимного отзыва перед отправкой и вычислением PoW.
     * @param {Object} input
     * @returns {{ ok: boolean, error: string, normalized: Object }}
     */
    function validateTeacherReviewInput({ teacherFio, sentiment, tags = [], text = '' } = {}) {
        const cleanFio = normalizeDisplayFio(teacherFio);
        const cleanText = String(text || '').trim().replace(/\s+/g, ' ');
        const cleanTags = Array.isArray(tags)
            ? Array.from(new Set(tags.filter(tag => REVIEW_QUICK_TAGS.includes(tag)))).slice(0, 5)
            : [];
        const normalized = { teacherFio: cleanFio, sentiment, tags: cleanTags, text: cleanText };

        if (!isValidTeacherFioFormat(cleanFio)) {
            return { ok: false, error: 'Некорректное ФИО преподавателя.', normalized };
        }
        if (!REVIEW_ALLOWED_SENTIMENTS.includes(sentiment)) {
            return { ok: false, error: 'Выберите общую оценку преподавателя.', normalized };
        }
        if (cleanText.length < REVIEW_TEXT_MIN_LENGTH) {
            return { ok: false, error: `Напишите хотя бы ${REVIEW_TEXT_MIN_LENGTH} символов по делу.`, normalized };
        }
        if (cleanText.length > REVIEW_TEXT_MAX_LENGTH) {
            return { ok: false, error: `Текст отзыва не должен превышать ${REVIEW_TEXT_MAX_LENGTH} символов.`, normalized };
        }
        if (/(https?:\/\/|www\.|t\.me\/|@[a-z0-9_]{3,})/i.test(cleanText)) {
            return { ok: false, error: 'Ссылки и @упоминания в отзыве запрещены.', normalized };
        }
        if (/(.)\1{7,}/.test(cleanText) || cleanText.split(/\s+/).filter(w => w.length >= 2).length < 2) {
            return { ok: false, error: 'Опишите впечатление подробнее (минимум 2 осмысленных слова).', normalized };
        }
        return { ok: true, error: '', normalized };
    }

    /**
     * Возвращает UTC-час в формате YYYY-MM-DDTHH для привязки клиентского Proof-of-Work.
     * @param {number|Date} [dateInput]
     * @returns {string}
     */
    function getUtcHourBucket(dateInput = Date.now()) {
        return new Date(dateInput).toISOString().slice(0, 13);
    }

    /**
     * Вычисляет SHA-256 hex-дайджест строки через нативный Web Crypto API.
     * @param {string} input
     * @returns {Promise<string>}
     */
    async function computeSha256Hex(input) {
        const webCrypto = (typeof crypto !== 'undefined' && crypto?.subtle)
            ? crypto
            : (typeof globalThis !== 'undefined' ? globalThis.crypto : null);
        if (!webCrypto?.subtle) {
            throw new Error('Web Crypto API недоступен в текущем окружении.');
        }
        const bytes = new TextEncoder().encode(String(input));
        const hashBuf = await webCrypto.subtle.digest('SHA-256', bytes);
        return Array.from(new Uint8Array(hashBuf), b => b.toString(16).padStart(2, '0')).join('');
    }

    /**
     * Вычисляет локальный одноразовый Proof-of-Work (SHA-256 с ведущими нулями) без трекинга пользователя.
     * @param {Object} params
     * @returns {Promise<{ powBucket: string, powNonce: string }>}
     */
    async function computeReviewPow({
        teacherFio,
        text,
        bucket = null,
        prefix = REVIEW_POW_PREFIX,
        maxAttempts = REVIEW_POW_MAX_ATTEMPTS
    }) {
        const powBucket = bucket || getUtcHourBucket();
        const cleanFio = normalizeDisplayFio(teacherFio);
        const cleanText = String(text || '').trim().replace(/\s+/g, ' ');
        const textDigest12 = (await computeSha256Hex(cleanText)).slice(0, 12);

        for (let nonce = 0; nonce < maxAttempts; nonce++) {
            const candidate = `${powBucket}|${cleanFio}|${textDigest12}|${nonce}`;
            const digest = await computeSha256Hex(candidate);
            if (digest.startsWith(prefix)) {
                return { powBucket, powNonce: String(nonce) };
            }
        }
        throw new Error('Превышен лимит попыток вычисления PoW.');
    }

    /**
     * Формирует строго обезличенный JSON payload отзыва (Zero PII и Zero Linkability).
     * @param {Object} params
     * @returns {Object}
     */
    function buildAnonymousReviewPayload({
        teacherFio,
        discipline = '',
        sentiment = '',
        tags = [],
        text = '',
        clientVersion = '0.0.0',
        pow = null
    }) {
        const cleanTags = Array.isArray(tags)
            ? Array.from(new Set(tags.filter(tag => REVIEW_QUICK_TAGS.includes(tag)))).slice(0, 5)
            : [];
        return {
            kind: 'teacher_review',
            teacherFio: normalizeDisplayFio(teacherFio),
            discipline: String(discipline || '').trim().replace(/\s+/g, ' ').slice(0, REVIEW_DISCIPLINE_MAX_LENGTH),
            sentiment: REVIEW_ALLOWED_SENTIMENTS.includes(sentiment) ? sentiment : '',
            tags: cleanTags,
            text: String(text || '').trim().replace(/\s+/g, ' ').slice(0, REVIEW_TEXT_MAX_LENGTH),
            powBucket: pow?.powBucket ? String(pow.powBucket) : getUtcHourBucket(),
            powNonce: pow?.powNonce !== undefined && pow?.powNonce !== null
                ? String(pow.powNonce)
                : '<вычислится при отправке>',
            clientVersion: String(clientVersion || '0.0.0').slice(0, 24)
        };
    }

    function resolveLocalReviewStorage(storage) {
        if (storage) return storage;
        try {
            return typeof localStorage !== 'undefined' ? localStorage : null;
        } catch {
            return null;
        }
    }

    /**
     * Проверяет локальную защиту от дублей и cooldown (хранится строго на устройстве, по сети не передаётся).
     * @param {string} teacherFio
     * @param {number} [nowMs]
     * @param {Storage|null} [storage]
     * @returns {{ alreadyReviewed: boolean, teacherCooldownRemainingMs: number, cooldownRemainingMs: number }}
     */
    function getLocalReviewGuardState(teacherFio, nowMs = Date.now(), storage = null) {
        const store = resolveLocalReviewStorage(storage);
        if (!store) return { alreadyReviewed: false, teacherCooldownRemainingMs: 0, cooldownRemainingMs: 0 };

        let teacherCooldownRemainingMs = 0;
        let cooldownRemainingMs = 0;
        const fioKey = normalizeName(teacherFio);

        try {
            const reviewedMap = JSON.parse(store.getItem(STORAGE_KEY_REVIEWED_TEACHERS) || '{}');
            const reviewedAt = (fioKey && reviewedMap && typeof reviewedMap === 'object') ? Number(reviewedMap[fioKey] || 0) : 0;
            if (Number.isFinite(reviewedAt) && reviewedAt > 0) {
                teacherCooldownRemainingMs = Math.max(0, REVIEW_TEACHER_COOLDOWN_MS - Math.max(0, nowMs - reviewedAt));
            }
        } catch {
            teacherCooldownRemainingMs = 0;
        }

        try {
            const lastSentAt = Number(store.getItem(STORAGE_KEY_REVIEW_LAST_SENT_AT) || 0);
            if (Number.isFinite(lastSentAt) && lastSentAt > 0) {
                cooldownRemainingMs = Math.max(0, REVIEW_COOLDOWN_MS - Math.max(0, nowMs - lastSentAt));
            }
        } catch {
            cooldownRemainingMs = 0;
        }

        return {
            alreadyReviewed: teacherCooldownRemainingMs > 0,
            teacherCooldownRemainingMs,
            cooldownRemainingMs
        };
    }

    /**
     * Сохраняет локальную пометку об отправке отзыва (исключительно локально, не передаётся на сервер).
     * @param {string} teacherFio
     * @param {number} [nowMs]
     * @param {Storage|null} [storage]
     */
    function markTeacherReviewedLocally(teacherFio, nowMs = Date.now(), storage = null) {
        const store = resolveLocalReviewStorage(storage);
        if (!store) return;

        const fioKey = normalizeName(teacherFio);
        try {
            const prev = JSON.parse(store.getItem(STORAGE_KEY_REVIEWED_TEACHERS) || '{}');
            const next = prev && typeof prev === 'object' && !Array.isArray(prev) ? prev : {};
            if (fioKey) next[fioKey] = nowMs;
            store.setItem(STORAGE_KEY_REVIEWED_TEACHERS, JSON.stringify(next));
            store.setItem(STORAGE_KEY_REVIEW_LAST_SENT_AT, String(nowMs));
        } catch {
            // Игнорируем ограничения квоты localStorage
        }
    }

    const MSE_SHARED = {
        PE_SCHEDULE_DAYS,
        API_CALENDAR_SEARCH_URL,
        WEEKDAY_RU_BY_JS_DAY,
        REVIEW_TEXT_MIN_LENGTH,
        REVIEW_TEXT_MAX_LENGTH,
        REVIEW_DISCIPLINE_MAX_LENGTH,
        REVIEW_COOLDOWN_MS,
        REVIEW_TEACHER_COOLDOWN_MS,
        REVIEW_POW_PREFIX,
        REVIEW_ALLOWED_SENTIMENTS,
        REVIEW_QUICK_TAGS,
        escapeHtml,
        normalizeName,
        normalizeDisplayFio,
        isValidTeacherFioFormat,
        validateTeacherReviewInput,
        getUtcHourBucket,
        computeSha256Hex,
        computeReviewPow,
        buildAnonymousReviewPayload,
        getLocalReviewGuardState,
        markTeacherReviewedLocally,
        decodeBase64Utf8,
        parseJwt,
        isDebug,
        readFriendsList,
        notifyUser,
        buildBlockedScheduleSlots,
        fetchBlockedScheduleSlots
    };

    global.MSE_SHARED = MSE_SHARED;

    if (typeof module !== 'undefined' && module.exports) {
        module.exports = MSE_SHARED;
    }
})(typeof window !== 'undefined' ? window : globalThis);
