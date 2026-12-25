const fs = require('node:fs/promises');
const http = require('node:http');
const path = require('node:path');
const { spawn } = require('node:child_process');
const { writePages } = require('./pages-export.cjs');

const root = path.join(__dirname, 'dist');
const port = Number(process.env.CABINET_PORT || 8843);
const pagesOutput=path.resolve(process.env.CABINET_PAGES_OUTPUT||path.join(__dirname,'github-pages'));
let exporting=false;
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp' };

function openBrowser() {
  if (!process.argv.includes('--open')) return;
  const address = 'http://127.0.0.1:' + port;
  if (process.platform === 'win32') {
    spawn('rundll32.exe', ['url.dll,FileProtocolHandler', address], { windowsHide: true, detached: true, stdio: 'ignore' }).unref();
  }
}

const server = http.createServer(async (req, res) => {
  try {
    const requested = decodeURIComponent(new URL(req.url, 'http://127.0.0.1').pathname);
    if(['/__export-pages','/__export-oge-pages'].includes(requested)&&req.method==='POST'){
      const localHosts=['127.0.0.1:'+port,'localhost:'+port];
      if(!localHosts.includes(req.headers.host)||req.headers.origin!=='http://'+req.headers.host||
        req.headers['content-type']!=='application/json'){
        res.writeHead(403).end();return;
      }
      if(exporting){res.writeHead(409).end();return;}
      exporting=true;
      try{
        const chunks=[];
        let length=0;
        for await(const chunk of req){
          length+=chunk.length;
          if(length>24*1024*1024){res.writeHead(413).end();return;}
          chunks.push(chunk);
        }
        const oge=requested==='/__export-oge-pages';await writePages(oge?path.join(root,'oge'):root,oge?path.join(pagesOutput,'oge'):pagesOutput,JSON.parse(Buffer.concat(chunks).toString('utf8')));
        res.writeHead(204).end();
      }catch(error){
        console.error('Ошибка сборки GitHub Pages:',error.message);
        res.writeHead(500).end();
      }finally{exporting=false;}
      return;
    }
    const preview=requested.startsWith('/github-pages/');
    const directory=preview?pagesOutput:root;
    const urlPath=preview?requested.slice('/github-pages'.length):requested;
    const file = path.resolve(directory, '.' + (urlPath === '/' ? '/index.html' : urlPath));
    const relative = path.relative(directory, file);
    if (!relative || relative.startsWith('..') || path.isAbsolute(relative) || !['GET', 'HEAD'].includes(req.method)) {
      res.writeHead(404).end();
      return;
    }
    const stat=await fs.stat(file);
    if(!stat.isFile()){res.writeHead(404).end();return}
    const etag='W/"'+stat.size+'-'+stat.mtimeMs+'"';
    const versioned=/-[a-f0-9]{16}.(?:json|svg|html|webp|jpg|gif|png)$/.test(file);
    const policy=versioned?'public,max-age=31536000,immutable':'private,no-cache';
    res.setHeader('ETag',etag);
    res.setHeader('Cache-Control',policy);
    if(req.headers['if-none-match']===etag){res.writeHead(304).end();return}
    let bytes = await fs.readFile(file);
    if(bytes.length>32768 && /\.(html|js|json|svg|css)$/i.test(file)){
      res.setHeader('Vary','Accept-Encoding');
      if((req.headers['accept-encoding']||'').split(',').some(x=>/^\s*gzip\s*$/i.test(x))){
        bytes=await require('node:util').promisify(require('node:zlib').gzip)(bytes,{level:1});
        res.setHeader('Content-Encoding','gzip');
      }
    }
    res.writeHead(200, {
      'Content-Type': types[path.extname(file).toLowerCase()] || 'application/octet-stream',
      'Referrer-Policy': 'no-referrer',
    });
    res.end(req.method === 'HEAD' ? undefined : bytes);
  } catch {
    res.writeHead(404).end();
  }
});
server.on('error', error => {
  if (error.code === 'EADDRINUSE') {
    console.error('Порт ' + port + ' уже занят. Если кабинет запущен, откройте http://127.0.0.1:' + port + '.');
    process.exitCode = 1;
    return;
  }
  throw error;
});
server.listen(port, '127.0.0.1', () => {
  console.log('Кабинет: http://127.0.0.1:' + port);
  console.log('Чтобы остановить кабинет, закройте это окно.');
  openBrowser();
});

