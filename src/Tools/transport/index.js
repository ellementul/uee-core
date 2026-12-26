const HOST_NAME = 'HostTransport'
const CLIENT_NAME = 'ClientTransport'

// Первое действие инструмента — начать получать ошибки транспорта
// и транслировать их через метод участника.
function subscribeToErrors(transport, currentMember) {
    transport.onError(error => currentMember.throwError(error))
}

// TODO: хост регистрируется в комнате как виртуальный участник,
// получает подписки от клиентов и передаёт сообщения в комнату.
function HostToolFactory({ currentMember, room, transport }) {
    subscribeToErrors(transport, currentMember)

    const connections = new Map()
    let connectionCounter = 0

    const tool = {
        type: 'host',

        // Объект может быть любого класса с интерфейсом Connection —
        // проверять цепочку наследования не нужно.
        addConnection(connection) {
            const wrapped = { uid: `connection${++connectionCounter}`, connection }
            connections.set(wrapped.uid, wrapped)
            return wrapped
        },
        connections() {
            return [...connections.values()]
        }
    }

    transport.onConnection(tool.addConnection.bind(tool))

    return tool
}

// TODO: клиент имитирует виртуальную внешнюю комнату,
// хранит подписки и отправляет их по транспорту.
function ClientToolFactory({ currentMember, transport }) {
    subscribeToErrors(transport, currentMember)

    const members = new Map()
    let connection = null

    const tool = {
        type: 'client',

        // Интерфейс внешней комнаты. Пока только наметка.
        addMember(member) {
            members.set(member.uid(), member)
        },
        sendEvent() {},
        subscribe() {},
        unsubscribe() {},
        memberUid() {},
        children() {
            return [...members.keys()]
        },

        addConnection(newConnection) {
            connection = newConnection
        },
        currentConnection() {
            return connection
        }
    }

    // Участник «вступает» в виртуальную комнату через тот же addMember.
    tool.addMember(currentMember)

    transport.onConnection(tool.addConnection.bind(tool))

    return tool
}

export function TransportTool({ transport, name } = {}) {
    if (typeof transport?.isHost !== 'boolean')
        throw new TypeError('Transport with a boolean isHost property is required')

    if (typeof transport.onError !== 'function')
        throw new TypeError('Transport with an onError(callback) method is required')

    if (typeof transport.onConnection !== 'function')
        throw new TypeError('Transport with an onConnection(callback) method is required')

    const isHost = transport.isHost

    return {
        name: name || (isHost ? HOST_NAME : CLIENT_NAME),
        ToolFactory: isHost
            ? depends => HostToolFactory({ ...depends, transport })
            : depends => ClientToolFactory({ ...depends, transport }),
        depends: {
            required: isHost
                ? [
                    { requiredName: 'currentMember', requiredMethods: ['uid', 'send', 'throwError'] },
                    { requiredName: 'room', requiredMethods: ['addMember', 'children', 'sendEvent'] }
                ]
                : [
                    { requiredName: 'currentMember', requiredMethods: ['uid', 'send', 'throwError'] }
                ]
        }
    }
}
