# Открытые проблемы

Подтверждённые текущие проблемы кода. Каждая проверена по исходникам (сверка на 2026-12-26). Решённые и подтверждённые проверкой проблемы удаляются в ретроспективе; причины и принятые решения остаются в истории сессии.

## Неограниченный рост `MemberFactory.caches`

`CACHE_LIMIT` (`src/Member/index.js:5`) ограничивает только размер `Set` внутри ключа (`src/Member/index.js:188-191`), но не количество самих ключей `${sourceUid}:${memberUid}` в `Map` (`src/Member/index.js:174-181`). `destroy()` кэш не очищает (`src/Member/index.js:309-332`). Ключи приходят из внешних событий, поэтому число ключей растёт без границы.

## Циклические зависимости в `addMember`

`src/Tools/room/tool.js:46-50` добавляет участника без проверки на себя/предков; `MemberFactory.addMember` — это прямой алиас (`src/Member/index.js:132`). В `room.sendEvent` → `sendOutside` → `room.sendEvent` нет visited-set или TTL (`src/Tools/room/tool.js:60-74`, `src/Member/index.js:167-171`). Два room, добавившие друг друга, дают `RangeError: Maximum call stack size exceeded` при отправке валидного внешнего события.

## `deepFreezeMsg` мутирует входные данные

`src/utils/deepFreeze.js:105-115` присваивает преобразованные значения в исходные массивы и объекты до `Object.freeze`. Дополнительно: `path.push` без `pop` (`:60`) даёт ложное срабатывание циклической ссылки на двух sibling-ссылках к одному объекту, хотя комментарий в файле обещает WeakSet (`:2`, `:55-60`).

## Один коллбэк в transport-интерфейсе

`Connection` и фабрики соединений хранят по одному коллбэку на событие (`src/Transport/InMemory/index.js:45-47,104-140,152-154,235-236,314-315`). Мультикаст выполняется перебором `Set` в `HostConnectionFactory` (`:234,250-255,268-276`), а `SerializationMiddleware` (`:148-222`) — декоратор, который только сериализует в JSON. Первоначальный тезис («рассылка управляется декоратором») не соответствует коду.

## `LogTool.send` хеширует не отправленное сообщение

`Member.send` создаёт `msg` и передаёт его в логирование (`src/Member/index.js:146-155`), но `LogTool.send` заново вызывает `typeMsg.createMsg(payload)` (`src/Tools/logging/tool.js:76-95`, особенно `:88`). Для типов со случайными полями (`hash`, `timestamp`) это другое сообщение, поэтому `msgHash` не совпадает с реально отправленным. Тест маскирует баг, используя тип без случайных полей (`src/Tools/logging/tool.test.js:164`).

## `destroy()` не останавливает участника и инструмент RelationTool

`recursiveTimer` бесконечно перепланирует `setTimeout` (`src/Tools/relations/tool.js:53-63`), хотя инструмент не предоставляет `destroy()` (`:114-137`). `Member.destroy()` вызывает только те `destroy`, которые есть у инструментов (`src/Member/index.js:309-332`), и не очищает `tools`, слушателей провайдера и флаг готовности: `isReadyToSend()` остаётся истинным (`:29-31`). Таймеры продолжают работать после `destroy()`; каждый `LoggerFactory` также создаёт такой таймер.

## `BrowserTicker` не освобождает Worker и Blob-URL

Worker создаётся из Blob-URL (`src/Ticker/browser.js:3-6`), но `stop()` только заменяет `onmessage` на пустую функцию (`:17-19`); `terminate()` и `URL.revokeObjectURL()` не вызываются. Каждый `EventPull` и `AsyncProvider` создаёт тикер (`src/EventPull/index.js:10`, `src/Provider/index.js:54`), поэтому Worker'ы с их `setInterval` накапливаются.

## `subscribedOutEvents` теряет типы и не очищается

Карта хранит один `msgType` на `memberUid` (`src/Member/index.js:290`): вторая подписка с тем же `memberUid` затирает первую. `leaveRoom` снимает только сохранённый тип и не удаляет записи карты (`:334-347`), поэтому после выхода из комнаты остаются устаревшие подписки и ссылки.

## `ClientToolFactory` не реализует внешний интерфейс комнаты

`src/Tools/transport/index.js:50-56` хранит участников, но не реализует `deleteMember`, а `memberUid()` возвращает `undefined`; `sendEvent`, `subscribe` и `unsubscribe` — пустые заглушки. `Member.setOutsideRoom` использует `room.memberUid()` как ключ `outsideRooms` (`src/Member/index.js:259-265`), поэтому клиентская комната попадает под ключ `undefined`, а `leaveRoom` не может её найти; `destroy()` вызывает `room.deleteMember` (`src/Member/index.js:309-326`) и падает с `TypeError`.

## Исключение подписчика прерывает рассылку и теряет событие

`Event.call` вызывает коллбэки без `try/catch` (`src/Event/index.js:81-96`), `Provider.sendEvent` — тоже (`src/Provider/index.js:8-13`). В `EventPull.tick` событие сначала извлекается `shift()`, затем передаётся коллбэку (`src/EventPull/index.js:21-28`): при исключении событие теряется, остальные подписчики не вызываются, а ошибка уходит в таймер.

## `loggingErrorEvent`: код пишет `error.name`, тип ждёт `error.sourceName`

Тип объявляет поля `message`, `stack`, `sourceName` (`src/Tools/logging/events.js:20-31`), а `sendError` передаёт `name` (`src/Tools/logging/tool.js:26-38`). Тип нестрогий (`events.js:31`), поэтому событие доставляется, но `error.sourceName` заполняется случайным значением из `type.rand()`, а реальное имя остаётся в лишнем поле `error.name`.

## Управление лимитами подписок

Повторный `on(id, callback)` без лимита не сбрасывает прежний лимит (`src/Event/index.js:66-74`), поэтому новый коллбэк удаляется после старого числа вызовов. Истёкшие лимиты удаляют коллбэк, но оставляют пустую запись в `Provider.listenerEvents` (`src/Provider/index.js:15-36`, `src/Event/index.js:81-96`): `offEvent` удаляет её только при следующем вызове. Дополнительно `Member.subscribe` превращает `limit = 0` в `-1` (`src/Member/index.js:203`).

## `relationsTree.getChildren` падает на неизвестном узле

В отличие от `getNode` и `getNodeAttr`, метод не вызывает `upsertNode` (`src/Tools/relationsTree/tool.js:66-78`): `nodes.get(nodeId)` возвращает `undefined`, и обращение к `.children` бросает `TypeError`.

## Тест `LoggerMember` пишет `mermaid.md` в корень репозитория

`genTopologyToMd()` вызывает `writeFileSync('./mermaid.md')` (`src/LoggerMember/index.js:20-26,42-44`), и тест вызывает этот метод (`src/LoggerMember/index.test.js:18`). Прогон тестов может изменять отслеживаемый файл в корне проекта.

## Мутация входных объектов при отправке

`Member.send` добавляет `sourceUid` прямо в переданный payload (`src/Member/index.js:146-149`), а `room.sendEvent` проставляет `timestamp` в переданное сообщение (`src/Tools/room/tool.js:60-74`). Для замороженных объектов это приведёт к исключению, для переиспользуемых — к неожиданному изменению исходных данных.

## `Member.send` не вычисляет `hash`, кэш дублей не работает

`Member.send` (`src/Member/index.js:146-155`) создаёт сообщение через `typeMsg.createMsg` и не вычисляет поле `hash`; у типов с полем `hash` остаётся случайное значение из `type.rand()`. `checkCache` (`src/Member/index.js:174-194`) сравнивает именно `msg.hash`, поэтому повторные внешние сообщения не отсекаются.
