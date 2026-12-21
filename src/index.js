const express = require('express')
const { createServer } = require('node:http')
const path = require('node:path')
const { Server } = require('socket.io')
const { attach } = require('./rooms')

function makeServer() {
  const app = express()
  const http = createServer(app)
  const io = new Server(http, { maxHttpBufferSize: 1500000 })
  attach(io)
  for (const route of ['/', '/admin', '/play', '/creator', '/converter']) {
    app.get(route, (_, res) =>
      res.sendFile(
        path.join(__dirname, ['/creator', '/converter'].includes(route) ? 'creator.html' : 'room.html'),
      ),
    )
  }
  app.get('/sync', (req, res) => {
    const now = Date.now()
    res
      .set('Cache-Control', 'no-store')
      .json({ diff: now - Number(req.query.client_time), server_time: now })
  })
  for (const dir of ['styles', 'scripts', 'fonts', 'assets'])
    app.use('/' + dir, express.static(path.join(__dirname, dir)))
  app.use('/katex', express.static(path.join(__dirname, '../node_modules/katex/dist')))
  for (const font of ['inter', 'space-grotesk']) {
    const file = font + '-latin-wght-normal.woff2'
    app.get('/type/' + font, (_, res) =>
      res.sendFile(path.join(__dirname, '../node_modules/@fontsource-variable', font, 'files', file)),
    )
  }
  return { http, io }
}
if (require.main === module) {
  const { http } = makeServer()
  http.listen(Number(process.env.PORT || 8000), process.env.HOST, () =>
    console.log('Countdown listening on port ' + http.address().port),
  )
}
module.exports = { makeServer }
