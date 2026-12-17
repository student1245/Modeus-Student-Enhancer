# 🎓 Modeus Student Enhancer (MSE)

🇷🇺 Русский | [🇬🇧 English](README_EN.md)

[![Latest Release](https://img.shields.io/github/v/release/student1245/Modeus-Student-Enhancer?label=version&color=16a34a)](https://github.com/student1245/Modeus-Student-Enhancer/releases/latest)
[![Firefox Add-on](https://img.shields.io/amo/v/modeus-student-enhancer?label=firefox&color=FF7139&logo=firefoxbrowser&logoColor=white)](https://addons.mozilla.org/firefox/addon/modeus-student-enhancer/)
[![License: MIT](https://img.shields.io/badge/license-MIT-lightgrey.svg)](LICENSE)

Бесплатное расширение с открытым кодом для [Модеуса ТюмГУ](https://utmn.modeus.org): понятные названия корпусов вместо шифров, расписание друзей и общие пары в 1 клик, отзывы на преподавателей, максимумы баллов в оценках, умная сетка физкультуры и защита от вылетов из аккаунта.

---

## Как выглядит в работе

<p align="center">
  <a href="docs/img/release-calendar.png"><img src="docs/img/release-calendar.png" alt="Расписание Modeus с расширением MSE" width="100%"></a>
  <br>
  <sub>Понятные названия корпусов («Главный корпус», «СоцГум», «ШЕН»), расписание друзей и подсветка общих пар</sub>
</p>

| Умный подбор физкультуры | Прозрачные оценки и пропуски |
| :---: | :---: |
| <a href="docs/img/release-pe-grid.png"><img src="docs/img/release-pe-grid.png" alt="Недельная сетка физкультуры и расписание друга" width="100%"></a><br>Недельная сетка секций с фильтрами, расписанием друга и местами | <a href="docs/img/release-grades.png"><img src="docs/img/release-grades.png" alt="Максимумы и потерянные баллы в оценках" width="100%"></a><br>Максимум за каждую встречу (`1.36 /3`) и итог потерянных баллов |

| Отзывы о преподавателях | Анонимный отзыв прямо в Модеусе |
| :---: | :---: |
| <a href="docs/img/release-reviews-tooltip.png"><img src="docs/img/release-reviews-tooltip.png" alt="Карточка отзывов о преподавателе" width="100%"></a><br>Рейтинг и отзывы при наведении на ФИО + кнопка быстрого добавления | <a href="docs/img/release-reviews-modal.png"><img src="docs/img/release-reviews-modal.png" alt="Встроенная форма анонимного отзыва" width="100%"></a><br>Без входа в Google-аккаунт, без передачи ФИО, группы и ID |

---

## Как установить

[![Установить в Firefox Add-ons](https://img.shields.io/badge/%D0%A3%D1%81%D1%82%D0%B0%D0%BD%D0%BE%D0%B2%D0%B8%D1%82%D1%8C%20%D0%B2-Firefox%20Add--ons-FF7139?style=for-the-badge&logo=firefoxbrowser&logoColor=white)](https://addons.mozilla.org/firefox/addon/modeus-student-enhancer/)
[![Скачать архив с GitHub Releases](https://img.shields.io/badge/%D0%A1%D0%BA%D0%B0%D1%87%D0%B0%D1%82%D1%8C%20%D0%B0%D1%80%D1%85%D0%B8%D0%B2-Chrome%20%7C%20%D0%AF%D0%BD%D0%B4%D0%B5%D0%BA%D1%81%20%7C%20Edge-4285F4?style=for-the-badge&logo=googlechrome&logoColor=white)](https://github.com/student1245/Modeus-Student-Enhancer/releases/latest)

### Firefox (ПК) — в 1 клик
Установите расширение со страницы [**Mozilla Add-ons (AMO)**](https://addons.mozilla.org/firefox/addon/modeus-student-enhancer/), затем откройте [Модеус](https://utmn.modeus.org/schedule-calendar/) и разрешите доступ к доменам. Обновления приходят автоматически.

### Chrome, Яндекс Браузер, Edge, Opera, Brave, Vivaldi — из архива
1. Скачайте `.zip` из раздела [последнего релиза](https://github.com/student1245/Modeus-Student-Enhancer/releases/latest) (*Assets*) и **распакуйте** в постоянную папку (например, в «Документы»).
2. Откройте страницу расширений (`chrome://extensions`, `browser://extensions` или `edge://extensions`) и включите **«Режим разработчика»** в правом верхнем углу.
3. Нажмите **«Загрузить распакованное расширение»** и выберите распакованную папку.
4. Заходите в [Модеус](https://utmn.modeus.org/schedule-calendar/) — всё работает!

> ⚠️ **Не удаляйте папку и не выключайте «Режим разработчика»:** начиная с Chrome 134 браузер автоматически отключает распакованные расширения, если этот тумблер выключен.

<details>
<summary>Адреса страниц расширений и таблица совместимости</summary>

| Браузер | Страница расширений | Поддержка |
| :--- | :--- | :---: |
| **Firefox (ПК)** | [Mozilla Add-ons (AMO)](https://addons.mozilla.org/firefox/addon/modeus-student-enhancer/) | ✅ (автообновление) |
| **Google Chrome / Chromium** | `chrome://extensions` | ✅ |
| **Яндекс Браузер** | `browser://extensions` | ✅ |
| **Microsoft Edge** | `edge://extensions` | ✅ |
| **Opera** | `opera://extensions` | ✅ |
| **Brave** | `brave://extensions` | ✅ |
| **Vivaldi** | `vivaldi://extensions` | ✅ |
| **Safari / мобильные браузеры** | — | ❌ не поддерживается |

</details>

---

## Безопасность и частые вопросы

- **Можно ли доверять расширению?** Да — весь код открыт без сборки и обфускации, политику работы с данными можно прочитать в [PRIVACY.md](PRIVACY.md). MSE работает поверх открытой вкладки, не обходит права Модеуса и не меняет оценки или записи без вашего нажатия.
- **Где хранятся пароль для «Запомнить меня» и список друзей?** Строго локально на вашем устройстве. Пароль шифруется, подставляется только на официальной странице входа ТюмГУ и стирается при отключении функции или ошибке входа.
- **Точно ли отзывы анонимны?** Да — форма работает без входа в Google и не читает ваши ФИО, ID студента, группу, сессию и cookies. Точный отправляемый JSON виден в предпросмотре внутри окна и во вкладке `F12 -> Network`.
- **Как обновлять расширение?** В **Firefox** обновления ставятся автоматически из AMO. В **Chrome / Яндекс / Edge / Opera / Brave** при выходе новой версии появится баннер вверху расписания: скачайте свежий архив из Releases, замените файлы в той же папке (настройки и друзья сохранятся) и нажмите **↻** на странице расширений.

<details>
<summary>Подробнее про модерацию отзывов и статус проекта</summary>

- **Откуда база отзывов:** база собрана из студенческих обсуждений и пополняется новыми отзывами. Если по преподавателю отзывов пока нет, в карточке пары и в разделе физкультуры появляется кнопка **«Нет отзывов · оставить первый»**.
- **Защита от накруток:** новые отзывы проходят премодерацию. Действует пауза между отправками (`60 сек` между отзывами и `6 часов` на одного преподавателя); при обрыве интернета окно и черновик не пропадают.
- **Статус проекта:** MSE — независимая студенческая инициатива, не связанная с ТюмГУ и командой Modeus.

</details>

---

## Обратная связь и разработка

- **Вопросы, баги и идеи:** пишите в Telegram-бот **[@Theguestroom_bot](https://t.me/Theguestroom_bot)** или открывайте задачу в [Issues](https://github.com/student1245/Modeus-Student-Enhancer/issues).
- **Разработчикам:** чистый ES6+ (Zero-Build), описание архитектуры — в [docs/architecture.md](docs/architecture.md), автотесты запускаются через `node --test tools-src/*.test.js`. Открыто к вашим PR!
