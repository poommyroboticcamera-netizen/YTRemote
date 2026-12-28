const vm = require('node:vm')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const source = fs.readFileSync('mac/service.cjs', 'utf8')
async function test(platform, command, noOpen) {
  const calls = []
  const launch = (file, args) => {
    calls.push([file, args])
    return { status: 0 }
  }
  const mock = {
    'node:path': platform === 'win32' ? require('node:path').win32 : require('node:path'),
    'node:fs': { readFileSync: () => JSON.stringify({ port: 43906, stopKey: 'test' }) },
    'node:child_process': {
      spawnSync: launch,
      spawn() {
        throw Error('unexpected server startup')
      },
    },
  }
  const context = {
    require: (name) => mock[name],
    __dirname: 'test',
    console,
    AbortSignal,
    setTimeout,
    process: {
      argv: ['node', 'service.cjs', command],
      chdir() {},
      platform,
      env: { SystemRoot: 'C:/Windows', BEAM_NO_OPEN: noOpen ? '1' : '0' },
    },
    fetch: async (url, opts) => {
      assert.equal(url, 'http://127.0.0.1:43906/' + (command === 'stop' ? 'stop' : 'health'))
      assert.equal(opts.headers['x-beam-stop'], 'test')
      return { ok: true, text: async () => 'ok' }
    },
  }
  await vm.runInNewContext(source, context)
  assert.equal(context.process.exitCode, undefined)
  if (command === 'stop' || noOpen) assert.equal(calls.length, 0)
  else {
    assert.equal(calls.length, 1)
    assert.match(
      calls[0][0],
      { win32: /System32\\rundll32.exe$/, darwin: /^\/usr\/bin\/open$/, linux: /^xdg-open$/ }[
        platform
      ],
    )
    assert.equal(calls[0][1].at(-1), 'http://127.0.0.1:43906/player')
  }
}
Promise.all(
  ['win32', 'darwin', 'linux'].flatMap((p) => [
    test(p, 'start', false),
    test(p, 'stop', false),
    test(p, 'start', true),
  ]),
).then(() => console.log('9 launcher simulation cases OK'))
