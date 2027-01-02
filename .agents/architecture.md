# Архитектура

## Стек

- JavaScript, ES-модули (`"type": "module"` в `package.json`). Сборки, TypeScript, линтера и проверки типов нет.
- Тесты: `ava` (`**/*.test.js`, `serial: true`) и `sinon` для моков. Браузерные наборы запускаются через `parcel`.
- Продуктовые зависимости: `@ellementul/message-types` (типы сообщений, зафиксированный коммит на GitHub), `mergician` (слияние payload), `sha1` (подписи типов и данных).
- Среда: Node.js и браузер. `src/Ticker/index.js` выбирает `NodeTicker` или `BrowserTicker` по наличию `globalThis.document`.

## Сценарии — где искать код

| Задача | Файл |
| --- | --- |
| Публичные экспорты пакета | `index.js` |
| Типы сообщений, `EventFactory`, валидация, подписи | `src/Event/index.js`, `src/Event/mergician.js` |
| Участник: комнаты, внешние комнаты, инструменты, кэш, отправка и подписки | `src/Member/index.js`, `src/Member/events.js` |
| Синхронная и асинхронная доставка событий | `src/Provider/index.js`, `src/EventPull/index.js`, `src/Ticker/*` |
| Комната как инструмент: маршрутизация, `inEvents`/`outEvents` | `src/Tools/room/tool.js`, `src/Tools/room/events.js` |
| Конечный автомат состояний | `src/Tools/state/index.js` |
| Ping, роли и статусы участников | `src/Tools/relations/tool.js`, `src/Tools/relations/events.js` |
| Логирование отправки, получения, подписок и ошибок | `src/Tools/logging/tool.js`, `src/Tools/logging/events.js` |
| Дерево связей по ping-сообщениям | `src/Tools/relationsTree/tool.js`, `src/Tools/relationsTree/events.js` |
| Хост и клиент транспорта как инструменты | `src/Tools/transport/index.js` |
| Интерфейс соединения | `src/Transport/index.js` |
| In-memory транспорт: реестр хостов, мок-соединение, middleware сериализации, фабрики | `src/Transport/InMemory/index.js` |
| Участник-логгер, генерация Mermaid-топологии | `src/LoggerMember/index.js` |
| Заморозка и нормализация payload, хеш ключей | `src/utils/deepFreeze.js`, `src/utils/hashOfKeysFromMap.js` |
| Описания для генерации документации | `src/Event/docs.yml`, `src/Member/docs.yml`, `src/Provider/docs.yml`, `src/Tools/docs.yml` |

## Потоки событий

1. **Отправка.** `MemberFactory.send(type, payload)` создаёт сообщение через `type.createMsg`, добавляет `sourceUid` для типов-наследников `sourceEvent`, передаёт его в логирование и затем в `sendEvent`. `sendEvent` направляет сообщение либо в `tools.room.sendEvent`, либо во все внешние комнаты через `sendOutside`.
2. **Комната.** `room.sendEvent` увеличивает счётчик внешних событий, при наличии внешней комнаты и валидности для `room.outEvents` отправляет сообщение наружу и всегда передаёт его в `provider.sendEvent`. Ошибки подписчиков не возвращаются из `room.sendEvent` отправителю.
3. **Провайдер.** `Provider` хранит клоны `EventFactory` по подписи `sign()`; `sendEvent` вызывает только те события, для которых `isValid(payload)`. `AsyncProvider` вместо немедленного вызова кладёт пары `{event, payload}` в `EventPull`, который разбирает очередь по тику `Ticker`.
4. **Подписка.** `MemberFactory.subscribe` оборачивает коллбэк для `getSelfEvent === false` и для `minimalExternalEvent` (дедупликация через `checkCache`), затем изолирует вызов callback: исключение подписчика не выходит в `Provider` и `send`, при подключённом `tools.logging` передаётся локально в `logging.sendError`, иначе не пробрасывается. После этого подписка регистрируется через комнату или через внешние комнаты. `room.subscribe` дополнительно ретранслирует подписку наружу, если тип входит в `inEvents`, и уведомляет логирование. Прямые подписки через `Provider.onEvent` в обход участника не изолированы.
5. **Инструменты.** Конфиг инструмента имеет вид `{ name, ToolFactory, depends: { required, optional } }`. `addTool` проверяет наличие обязательных методов у зависимостей; после создания инструмента вызывается его `subscribeEvents`, если участник готов к отправке. `destroy()` участника вызывает `destroy()` только у инструментов, которые его реализуют; у `RelationTool` такого метода нет (см. `.agents/problems.md`).

## Тесты

- Юнит-тесты AVA лежат рядом с кодом: `index.test.js` и `src/**/*.test.js`.
- Графовые сценарии и нагрузочные тесты: `graphs_tests/*.test.js` (6 файлов: `POS`, `bottom_fork`, `cross`, `romb`, `top_fork`, `performance`); тоже выполняются `npm test`.
- Браузерные наборы: `src/Ticker/test.html` + `src/Ticker/test.browser.js` и `src/Member/browser.tests/member/index.html` + `test.browser.js`; полифилы Node-API для браузера перечислены в `devDependencies`.
- Запуск и команды — в `.agents/environment.md`.
