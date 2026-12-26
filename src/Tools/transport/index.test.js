import test from 'ava'
import sinon from 'sinon'
import { MemberFactory } from '../../Member/index.js'
import { TransportTool } from './index.js'

const hostTransport = () => ({ isHost: true, onError() {}, onConnection() {} })
const clientTransport = () => ({ isHost: false, onError() {}, onConnection() {} })

test('factory returns a host config with the room dependency', t => {
    const config = TransportTool({ transport: hostTransport() })

    t.is(config.name, 'HostTransport')
    t.is(typeof config.ToolFactory, 'function')
    t.deepEqual(
        config.depends.required.map(dependency => dependency.requiredName),
        ['currentMember', 'room']
    )
})

test('factory returns a client config without the room dependency', t => {
    const config = TransportTool({ transport: clientTransport() })

    t.is(config.name, 'ClientTransport')
    t.is(typeof config.ToolFactory, 'function')
    t.deepEqual(
        config.depends.required.map(dependency => dependency.requiredName),
        ['currentMember']
    )
})

test('factory requires a transport with a boolean isHost', t => {
    t.throws(() => TransportTool(), {
        message: /Transport with a boolean isHost property is required/
    })
    t.throws(() => TransportTool({ transport: {} }), {
        message: /Transport with a boolean isHost property is required/
    })
    t.throws(() => TransportTool({ transport: { isHost: true } }), {
        message: /onError\(callback\) method is required/
    })
    t.throws(() => TransportTool({ transport: { isHost: true, onError() {} } }), {
        message: /onConnection\(callback\) method is required/
    })
})

test('host tool requires a room and is registered by its name', t => {
    const member = new MemberFactory()

    t.throws(() => member.addTool(TransportTool({ transport: hostTransport() })), {
        message: /Not found depend: room/
    })

    member.makeRoom()
    t.notThrows(() => member.addTool(TransportTool({ transport: hostTransport() })))
    t.is(member.tools.HostTransport.type, 'host')
})

test('client tool can be attached without a room', t => {
    const member = new MemberFactory()

    t.notThrows(() => member.addTool(TransportTool({ transport: clientTransport() })))
    t.is(member.tools.ClientTransport.type, 'client')
})

test('custom tool name overrides the default', t => {
    const member = new MemberFactory()
    member.makeRoom()

    member.addTool(TransportTool({ transport: hostTransport(), name: 'Gateway' }))

    t.is(member.tools.Gateway.type, 'host')
    t.falsy(member.tools.HostTransport)
})

test('client tool imitates the external room interface', t => {
    const member = new MemberFactory()
    member.addTool(TransportTool({ transport: clientTransport() }))

    const tool = member.tools.ClientTransport
    for (const method of ['addMember', 'sendEvent', 'subscribe', 'unsubscribe', 'memberUid', 'children'])
        t.is(typeof tool[method], 'function', method)

    t.notThrows(() => {
        tool.sendEvent()
        tool.subscribe()
        tool.unsubscribe()
        tool.memberUid()
    })
})

test('client tool adds its current member through addMember', t => {
    const member = new MemberFactory()
    member.addTool(TransportTool({ transport: clientTransport() }))

    const tool = member.tools.ClientTransport
    t.deepEqual(tool.children(), [member.uid()])

    const other = new MemberFactory()
    tool.addMember(other)
    t.deepEqual(tool.children(), [member.uid(), other.uid()])
})

test('tool registers an error callback on the transport first', t => {
    for (const transport of [hostTransport(), clientTransport()]) {
        let onErrorCallback
        transport.onError = callback => { onErrorCallback = callback }

        const member = new MemberFactory()
        member.makeRoom()
        member.addTool(TransportTool({ transport }))

        t.is(typeof onErrorCallback, 'function')
    }
})

test('transport errors are translated through the member method', t => {
    let onErrorCallback
    const transport = {
        ...clientTransport(),
        onError: callback => { onErrorCallback = callback }
    }

    const member = new MemberFactory()
    const throwError = sinon.stub(member, 'throwError')
    member.addTool(TransportTool({ transport }))

    const error = new Error('transport failure')
    onErrorCallback(error)

    t.true(throwError.calledOnceWith(error))
})

test('host pools every connection with its own uid', t => {
    let onConnectionCallback
    const transport = {
        ...hostTransport(),
        onConnection: callback => { onConnectionCallback = callback }
    }

    const member = new MemberFactory()
    member.makeRoom()
    member.addTool(TransportTool({ transport }))

    const tool = member.tools.HostTransport
    t.is(typeof onConnectionCallback, 'function')
    t.is(typeof tool.addConnection, 'function')

    const first = { send() {} }
    const second = { send() {} }
    const wrapped = onConnectionCallback(first)
    onConnectionCallback(second)

    t.is(wrapped.connection, first)
    t.truthy(wrapped.uid)
    t.deepEqual(tool.connections().map(item => item.connection), [first, second])
    t.not(tool.connections()[0].uid, tool.connections()[1].uid)
})

test('client keeps only its current connection', t => {
    let onConnectionCallback
    const transport = {
        ...clientTransport(),
        onConnection: callback => { onConnectionCallback = callback }
    }

    const member = new MemberFactory()
    member.addTool(TransportTool({ transport }))

    const tool = member.tools.ClientTransport
    t.is(tool.currentConnection(), null)

    const first = { send() {} }
    onConnectionCallback(first)
    t.is(tool.currentConnection(), first)

    const second = { send() {} }
    onConnectionCallback(second)
    t.is(tool.currentConnection(), second)
})
