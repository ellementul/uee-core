# Сквозные инварианты

Поведение, которое должно сохраняться при изменениях кода. Номера строк сверены с исходниками на 2026-11-27; при расхождении доверять коду.

## События и подписки

1. **Подпись типа — идентификатор события.** `EventFactory.sign()` возвращает `sha1(type.toJSON())`; `Provider` хранит слушателей по этой подписи и клонирует `EventFactory` (`src/Event/index.js:48-50`, `src/Provider/index.js:15-23`). Изменение типа меняет ключ подписки.
2. **Сообщение строится из шаблона типа.** `createMsg` берёт `type.rand()`, сливает payload через `mergician` целиком заменяя массивы из payload, и при `validation` бросает `TypeError` на невалидный результат (`src/Event/index.js:22-42,108-113`). `isValid` — инверсия `type.test` (`src/Event/index.js:52-64`).
3. **Подписка идентифицируется id и лимитом.** `on(id, callback, limit)` перезаписывает коллбэк с тем же id; при `limit >= 0` счётчик уменьшается на каждом `call`, и после исчерпания коллбэк удаляется; `off` удаляет коллбэк и лимит (`src/Event/index.js:66-96`). `Provider.offEvent` удаляет событие из реестра, когда коллбэков не осталось (`src/Provider/index.js:25-36`).
4. **Доставка только валидных сообщений.** `Provider.sendEvent` вызывает коллбэки только у событий, прошедших `isValid`; `AsyncProvider` откладывает вызов через `EventPull` и `Ticker` (`src/Provider/index.js:8-13,56-62`, `src/EventPull/index.js:16-28`).

## Участник и комнаты

5. **Отправка и подписка возможны только при подключении.** `isReadyToSend()` истинен при наличии `tools.room` или хотя бы одной внешней комнаты; иначе `sendEvent`, `subscribe` и `unsubscribe` бросают ошибку (`src/Member/index.js:29-35,158-165,227-232,243-252`).
6. **Маршрутизация комнаты симметрична.** `room.sendEvent` всегда передаёт сообщение в `provider`, но наружу уходит только сообщение, валидное для `room.outEvents`, и только если сам участник подключён к внешней комнате; `timestamp` проставляется при отсутствии (`src/Tools/room/tool.js:60-74`). Входящая подписка ретранслируется наружу, только если тип входит в `room.inEvents` (`src/Tools/room/tool.js:76-100`).
7. **Внешние сообщения дедуплицируются.** `checkCache` пропускает повтор по `hash` в разрезе `${sourceUid}:${memberUid}`; на каждый ключ хранится не более `CACHE_LIMIT = 100` хешей, при превышении удаляется самый старый (`src/Member/index.js:5,174-194`). Фильтр применяется только к `minimalExternalEvent` (`src/Member/index.js:218-224`).
8. **Внешние комнаты и инструменты.** `setOutsideRoom` вызывает `onJoinRoom` и заново подписывает инструменты с `roomUids()`; `leaveRoom` снимает только подписки, зарегистрированные через `subscribeOut` (`src/Member/index.js:259-278,280-307,334-347`). `deleteMember()` не вызывает `onDestroy()` — это делает только явный `destroy()` (`src/Member/index.js:309-332`, `src/Tools/room/tool.js:51-58`).

## Инструменты

9. **Инструмент подключается через контракт зависимостей.** `addTool` проверяет обязательные и необязательные зависимости по имени и списку методов; обращение к `currentMember.subscribe` вне `subscribeEvents` запрещено (`src/Member/index.js:50-114`). `subscribeEvents` вызывается только у готового к отправке участника (`src/Member/index.js:105-110,135-139,267-273`).
10. **`StateTool`: wildcard не является состоянием.** `ANY_STATE` допустим только в переходах, но не может быть установлен `setState`; self-переход `X → X` отклоняется; начальное состояние обязано входить в `possibleValues` (`src/Tools/state/index.js:15-16,37-39,74-88`).
11. **Ошибки не теряются.** `throwError` отправляет ошибку в `logging.sendError`, если инструмент логирования подключён, иначе пробрасывает её (`src/Member/index.js:350-355`).

## Транспорт

12. **Интерфейс соединения фиксирован.** `AbstractConnection` описывает `send`, `onMessage`, `close`, `onClose`, `onError`; middleware сохраняет тот же интерфейс (`src/Transport/index.js`, `src/Transport/InMemory/index.js:148-218`).
13. **Транспорт для инструмента проверяется по контракту.** `TransportTool` требует булево свойство `isHost` и методы `onError(callback)` и `onConnection(callback)`; хост дополнительно требует инструмент комнаты с `addMember`, `children`, `sendEvent` (`src/Tools/transport/index.js:77-105`).
