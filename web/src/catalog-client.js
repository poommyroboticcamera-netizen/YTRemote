const url = '/catalog.js?v=ipad1'

function loadInline() {
  if (window.beamCatalogLookup) return Promise.resolve(window.beamCatalogLookup)
  return new Promise((resolve,reject) => {
    const script = document.createElement('script')
    const timer = setTimeout(fail,20000)
    function finish() {
      clearTimeout(timer)
      script.remove()
    }
    function fail() {
      finish()
      reject(new Error('Catalog unavailable'))
    }
    script.onload = () => {
      if (!window.beamCatalogLookup) return fail()
      finish()
      resolve(window.beamCatalogLookup)
    }
    script.onerror = fail
    script.src = url
    document.head.append(script)
  })
}

export function catalogClient(receive, fail, fallback=loadInline) {
  let worker, timer, inline
  const waiting = new Map()
  function runInline(message) {
    inline.then(lookup => {
      if (waiting.get(message.op) !== message) return
      waiting.delete(message.op)
      try { receive(lookup(message)) } catch { fail(message) }
    }, () => {
      if (waiting.get(message.op) !== message) return
      waiting.delete(message.op)
      fail(message)
    })
  }
  function useInline() {
    clearTimeout(timer)
    worker?.terminate()
    worker = null
    inline = fallback()
    inline.catch(() => { inline = null })
    for (const message of waiting.values()) runInline(message)
  }
  return message => {
    // Retain only the latest search and recommendation while loading the index.
    waiting.set(message.op,message)
    if (inline) return runInline(message)
    try {
      if (!worker) {
        const current = worker = new Worker(url)
        current.onmessage = ({data}) => {
          if (worker !== current) return
          const op = data.picks ? 'recommend' : 'search'
          const request = waiting.get(op)
          if (!request || (op === 'search' && request.seq !== data.seq)) return
          waiting.delete(op)
          if (!waiting.size) clearTimeout(timer)
          receive(data)
        }
        current.onerror = current.onmessageerror = () => {
          if (worker === current) useInline()
        }
      }
      clearTimeout(timer)
      timer = setTimeout(useInline,12000)
      worker.postMessage(message)
    } catch { useInline() }
  }
}
