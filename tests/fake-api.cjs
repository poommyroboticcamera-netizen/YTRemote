// Stub external metadata endpoints in the isolated test process only.
global.fetch = async (url) => {
  const id = url.searchParams.get('url')?.split('v=')[1]
  if (id) return Response.json({ title: 'Test ' + id, author_name: 'Beam Test' })
  if (url.pathname.endsWith('/search'))
    return Response.json({ items: [{ id: { videoId: 'AAAAAAAAAAA' } }] })
  return Response.json({
    items: [
      {
        id: 'AAAAAAAAAAA',
        snippet: { title: 'Test <script>unsafe()</script>', channelTitle: 'Test channel' },
        status: { embeddable: true },
        contentDetails: { duration: 'PT4M' },
      },
    ],
  })
}
