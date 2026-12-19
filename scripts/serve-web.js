/**
 * Browser play harness for the WeChat mini-game.
 * Serves the repo and a freshly bundled game.js (no WeChat devtools required).
 *
 *   node scripts/serve-web.js
 *   open http://127.0.0.1:41773/
 */
var http = require('http');
var fs = require('fs');
var path = require('path');
var bundle = require('./bundle-web.js');

var ROOT = path.resolve(__dirname, '..');
var PORT = parseInt(process.env.PORT || '41773', 10);
var HOST = process.env.HOST || '0.0.0.0';
var script = bundle.build('game.js');

var TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.ttf': 'font/ttf',
  '.mp3': 'audio/mpeg',
  '.json': 'application/json; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.css': 'text/css; charset=utf-8'
};

var server = http.createServer(function (req, res) {
  var url = decodeURIComponent((req.url || '/').split('?')[0]);
  if (url === '/web/bundle.js') {
    res.writeHead(200, {
      'Content-Type': 'text/javascript; charset=utf-8',
      'Cache-Control': 'no-store'
    });
    res.end(script);
    return;
  }
  if (url === '/') url = '/web/play.html';
  else if (url === '/en' || url === '/en/') url = '/web/en.html';
  else if (url === '/youtube' || url === '/youtube/') url = '/web/youtube-mock.html';
  var file = path.normalize(path.join(ROOT, url));
  if (file.indexOf(ROOT) !== 0) {
    res.writeHead(403);
    res.end('forbidden');
    return;
  }
  fs.readFile(file, function (err, data) {
    if (err) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('not found');
      return;
    }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream' });
    res.end(data);
  });
});

server.listen(PORT, HOST, function () {
  console.log('Animal Squares browser harness http://127.0.0.1:' + PORT + '/');
});
