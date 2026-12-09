# Окружение и команды

## Команды чтения

Доступны на этапе планирования. Не изменяют состояние проекта:

- просмотр файлов: `cat <path>`, `sed -n 'A,Bp' <path>`;
- поиск по содержимому: `rg '<pattern>' <path>`, `grep -R '<pattern>' <path>`;
- перечисление и история: `find <path> -type f`, `git status --short`, `git log --oneline -n <N>`, `git diff -- <path>`, `git show <ref>:<path>`.

Если нет уверенности, что команда только читает информацию, — не выполнять её. `npm test` и браузерные прогоны к чтению не относятся.

## Команды реализации и проверки

Выполняются на этапе реализации:

- `npm test` — все тесты AVA (`ava.files = ["**/*.test.js"]`, `serial: true`).
- `npx ava <path/to/file.test.js>` — отдельный файл; `npx ava --match '<pattern>'` — выборочные тесты.
- `npm run test:w` — AVA в режиме наблюдения.
- `npm run test:browser:ticker` — браузерный набор тикера через `parcel` (`src/Ticker/test.html`).
- `npm run test:browser:member` — браузерный набор участника через `parcel` (`src/Member/browser.tests/member/index.html`).

В проекте **нет** команд сборки, проверки типов, prisma, `local:prod` и локального сайта для презентации. Зависимости уже установлены в `node_modules`; `@ellementul/message-types` подключён с зафиксированного коммита в `package.json`.

## Особенности окружения

- Модули ESM: импорты с явными `.js`-расширениями, `type: "module"`.
- Node-API в браузерных тестах подменяются пакетами из `devDependencies`: `assert`, `buffer`, `path-browserify`, `process`, `util`.
- Выбор тикера зависит от `globalThis.document` (`src/Ticker/index.js`); в браузере и Node работают разные реализации.
- Тесты пишутся на AVA с моками `sinon`; паттернов `jest.*` в стеке нет.
