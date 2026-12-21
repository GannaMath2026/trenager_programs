'use strict';
const fs = require('node:fs/promises');
const http = require('node:http');
const path = require('node:path');
const { networkInterfaces } = require('node:os');
const { randomBytes, randomUUID, createHash } = require('node:crypto');
const { spawn } = require('node:child_process');
const { assert, editProfile, project, update } = require('./model.cjs');
const { writePages }=require('./pages-export.cjs');

const port = 8844;
const loopback = '127.0.0.1';
const address = 'http://' + loopback + ':' + port;
const virtual = /virtual|vethernet|wsl|hyper-v|vmware|virtualbox|vpn/i;
const interfaces = Object.entries(networkInterfaces()).sort(([a],[b]) => Number(virtual.test(a))-Number(virtual.test(b)));
const localOnly = process.env.OGE_LOCAL_ONLY === '1';
const lan = localOnly ? [] : interfaces.flatMap(([,items]) => items).filter(item =>
  item.family === 'IPv4' && !item.internal && /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(item.address)
).map(item => item.address);
const allowedHosts = new Set([loopback, 'localhost', ...lan].map(host => host + ':' + port));
const root = path.join(__dirname, 'dist');
const storeDir = path.resolve(process.env.OGE_DATA_DIR || path.join(__dirname, '.data'));
const database = path.join(storeDir, 'cabinet.json');
const photos = path.join(storeDir, 'photos');
const pagesDir=path.resolve(process.env.OGE_PAGES_DIR || path.join(__dirname,'github-pages'));
const token = () => randomBytes(32).toString('hex');
const hash = value => createHash('sha256').update(value).digest('hex');
const tokenPattern = /^[a-f0-9]{64}$/;
const idPattern = /^[a-f0-9-]{36}$/;
const cookie = (key, value, age) => key + '=' + value + '; Path=/; HttpOnly; SameSite=Strict; Max-Age=' + age;
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8' };
const empty = () => ({ students: {}, invites: {}, sessions: {} });
let state;
let writes = Promise.resolve();
let pagesWrites=Promise.resolve();

function exportPages(){
  const pending=pagesWrites.then(()=>writePages(root,pagesDir,state));
  pagesWrites=pending.catch(()=>{});
  return pending;
}

function mutate(operation) {
  const pending = writes.then(async () => {
    const next = structuredClone(state);
    const result = await operation(next);
    const staging = database + '.tmp';
    await fs.writeFile(staging, JSON.stringify(next), { mode: 0o600 });
    await fs.rename(staging, database);
    state = next;
    return result;
  });
  writes = pending.catch(() => {});
  return pending;
}

function json(res, body, status = 200) {
  res.writeHead(status, { 'Content-Type': types['.json'] });
  res.end(JSON.stringify(body));
}

async function body(req) {
  assert(/^application\/json(?:;|$)/i.test(req.headers['content-type'] || ''), 'Ожидались данные кабинета.', 415);
  assert(Number(req.headers['content-length'] || 0) <= 2_000_000, 'Фотография слишком большая.', 413);
  let length = 0;
  const chunks = [];
  for await (const chunk of req) {
    length += chunk.length;
    assert(length <= 2_000_000, 'Фотография слишком большая.', 413);
    chunks.push(chunk);
  }
  try { return JSON.parse(Buffer.concat(chunks).toString('utf8')); }
  catch { assert(false, 'Данные не удалось прочитать.'); }
}

function credentials(req, res, view) {
  const jar = Object.fromEntries((req.headers.cookie || '').split(';').map(part => part.trim().split('=')));
  if (view === 'teacher' && req.socket.remoteAddress === loopback && [address, 'http://localhost:' + port].includes('http://' + req.headers.host)) {
    return { role: 'teacher' };
  }
  const key = jar.oge_student;
  const session = tokenPattern.test(key || '') && state.sessions[hash(key)];
  if (session?.expires > Date.now()) return { role: 'student', studentId: session.studentId };
  if (req.socket.remoteAddress === loopback && ['127.0.0.1:' + port, 'localhost:' + port].includes(req.headers.host)) return { role: 'teacher' };
  return { role: '' };
}

async function api(req, res, url) {
  const who = credentials(req, res, url.searchParams.get('view'));
  if (req.method === 'GET' && url.pathname === '/api/session') {
    return json(res, { ...who, addresses: who.role === 'teacher' ? lan.map(ip => 'http://' + ip + ':' + port) : [] });
  }
  if (req.method === 'GET' && url.pathname === '/api/photo') {
    assert(who.role, 'Войдите в кабинет.', 401);
    const studentId = who.role === 'teacher' ? url.searchParams.get('student') : who.studentId;
    const task = url.searchParams.get('task');
    assert(idPattern.test(studentId || '') && /^[a-z0-9]+$/.test(task || ''), 'Фото не найдено.', 404);
    const photo = state.students[studentId]?.records[task]?.photo;
    assert(photo, 'Фото не найдено.', 404);
    const bytes = idPattern.test(photo) ? await fs.readFile(path.join(photos, photo + '.jpg')) :
      Buffer.from(photo.slice(23), 'base64');
    res.writeHead(200, { 'Content-Type': 'image/jpeg' });
    return res.end(bytes);
  }
  assert(req.method === 'POST' && url.pathname === '/api/cabinet', 'Страница не найдена.', 404);
  assert(req.headers.origin === 'http://' + req.headers.host, 'Запрос открыт с другого сайта.', 403);
  const data = await body(req);
  assert(data && typeof data === 'object' && !Array.isArray(data), 'Неверный запрос.');
  const { action } = data;
  if (action === 'redeem') {
    assert(typeof data.token === 'string' && tokenPattern.test(data.token), 'Проверьте ссылку приглашения.', 403);
    const secret = token();
    const age = data.publicDevice ? 3600 : 90 * 86400;
    await mutate(next => {
      const key = hash(data.token);
      const invite = next.invites[key];
      assert(invite && (invite.permanent || invite.expires > Date.now()), 'Ссылка отозвана или устарела.', 403);
      if (!invite.permanent) delete next.invites[key];
      next.sessions[hash(secret)] = { studentId: invite.studentId, expires: Date.now() + age * 1000 };
    });
    res.setHeader('Set-Cookie', cookie('oge_student', secret, age));
    return json(res, {});
  }
  assert(who.role, 'Войдите по приглашению учителя.', 401);
  if (action === 'signout') {
    const secret = /(?:^|;\s*)oge_student=([a-f0-9]{64})(?:;|$)/.exec(req.headers.cookie || '')?.[1];
    if (who.role === 'student' && secret) await mutate(next => { delete next.sessions[hash(secret)]; });
    res.setHeader('Set-Cookie', cookie('oge_student', '', 0));
    return json(res, {});
  }
  if (action === 'list') {
    assert(who.role === 'teacher', 'Действие доступно учителю.', 403);
    return json(res, Object.values(state.students).map(({ id, name, group }) => ({ id, name, group })));
  }
  if (action === 'create') {
    assert(who.role === 'teacher', 'Действие доступно учителю.', 403);
    const student = { id: randomUUID(), records: {}, homework: [] };
    editProfile(student, data);
    await mutate(next => { next.students[student.id] = student; });
    return json(res, { id: student.id });
  }
  if (action === 'save-progress') {
    assert(who.role === 'teacher', 'Действие доступно учителю.', 403);
    assert(Array.isArray(data.edits), 'Проверьте список назначений.');
    await mutate(next => {
      for (const edit of data.edits) {
        const student = next.students[edit.pupil];
        assert(idPattern.test(edit.pupil) && student, 'Ученик не найден.', 404);
        update(student, 'teacher', {action:'marked-assignment', trainer:edit.trainer, taskIds:edit.ids});
      }
      next.pagesEnabled = true;
    });
    await exportPages();
    return json(res, {});
  }
  const studentId = who.role === 'teacher' ? data.studentId : who.studentId;
  assert(typeof studentId === 'string' && idPattern.test(studentId) && state.students[studentId], 'Выберите ученика.', 404);
  if (action === 'read') return json(res, project(state.students[studentId]));
  if(['pages-access','pages-create','pages-revoke'].includes(action)){
    assert(who.role==='teacher','Действие доступно учителю.',403);
    if(action!=='pages-access'){
      let base;
      if(action==='pages-create' && typeof data.base==='string'){
        try{base=data.base.trim()?new URL(data.base.trim()):null;}catch{assert(false,'Проверьте адрес GitHub Pages.');}
        assert(!base || base.protocol==='https:' && base.hostname.endsWith('.github.io') && !base.username &&
          !base.password && !base.search && !base.hash,'Укажите адрес вида https://имя.github.io/репозиторий/.');
        if(base)base.pathname=base.pathname.replace(/\/?$/,'/');
      }
      await mutate(next=>{
        const access=next.students[studentId].access??={};
        if(action==='pages-create'){
          access.pages??=token();
          if(base!==undefined)next.pagesBase=base?.href||'';
        }else delete access.pages;
        next.pagesEnabled=true;
      });
      await exportPages();
    }
    return json(res,{token:state.students[studentId].access?.pages || '',base:state.pagesBase || '',preview:'/github-pages/'});
  }
  if (action === 'invite' || action === 'revoke') {
    assert(who.role === 'teacher', 'Действие доступно учителю.', 403);
    const secret=await mutate(next => {
      const student=next.students[studentId];
      const access=student.access??={};
      if(action==='invite' && access.local) return access.local;
      for (const [key, invite] of Object.entries(next.invites)) {
        if (invite.studentId === studentId || !invite.permanent && invite.expires <= Date.now()) delete next.invites[key];
      }
      if (action==='revoke') {
        delete access.local;
        for(const [key,session] of Object.entries(next.sessions)) if(session.studentId===studentId) delete next.sessions[key];
        return null;
      }
      access.local=token();
      next.invites[hash(access.local)]={studentId,permanent:true};
      return access.local;
    });
    return json(res, secret ? { token:secret } : {});
  }
  const photoAction = action === 'submit' || action === 'remove-photo';
  const photoKey = action === 'submit' ? randomUUID() : null;
  const newPath = photoKey ? path.join(photos, photoKey + '.jpg') : null;
  let oldKey;
  let result;
  try {
    result = await mutate(async next => {
      const student = next.students[studentId];
      if (photoAction) oldKey = student.records[data.taskId]?.photo;
      const outcome = update(student, who.role, { ...data, photoKey });
      if (newPath) await fs.writeFile(newPath, outcome, { flag:'wx', mode:0o600 });
      const record=project(student);
      return action.startsWith('it-') ? {record,outcome} : record;
    });
  } catch (error) {
    if (newPath) await fs.rm(newPath, { force:true }).catch(console.error);
    throw error;
  }
  if (typeof oldKey === 'string' && idPattern.test(oldKey)) {
    await fs.rm(path.join(photos, oldKey + '.jpg'), { force:true }).catch(console.error);
  }
  if(state.pagesEnabled && ['profile','assign','marked-assignment','archive'].includes(action))await exportPages();
  return json(res, result);
}

const server = http.createServer(async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Content-Security-Policy', "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data:; object-src 'none'; base-uri 'none'");
  try {
    assert(allowedHosts.has(req.headers.host), 'Адрес кабинета недоступен.', 403);
    const url = new URL(req.url, address);
    if (url.pathname.startsWith('/api/')) return await api(req, res, url);
    assert(['GET', 'HEAD'].includes(req.method), 'Страница не найдена.', 404);
    let requested = decodeURIComponent(url.pathname);
    const published=requested.startsWith('/github-pages/');
    const directory=published?pagesDir:root;
    if(published)requested=requested.slice('/github-pages'.length);
    if (['/it1.html','/it2.html','/it3.html'].includes(requested)) {
      res.removeHeader('X-Frame-Options');
      res.setHeader('Content-Security-Policy',
        "default-src 'none'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src data: blob:; frame-ancestors 'self'; base-uri 'none'; sandbox allow-scripts allow-same-origin");
    }
    const file = path.resolve(directory, '.' + (requested === '/' ? '/index.html' : requested));
    const relative = path.relative(directory, file);
    assert(relative && !relative.startsWith('..') && !path.isAbsolute(relative), 'Страница не найдена.', 404);
    const type = types[path.extname(file)];
    assert(type, 'Страница не найдена.', 404);
    const bytes = await fs.readFile(file);
    res.writeHead(200, { 'Content-Type': type });
    res.end(req.method === 'HEAD' ? undefined : bytes);
  } catch (error) {
    const status = error.status || (error.code === 'ENOENT' ? 404 : 500);
    if (status === 500) console.error(error);
    if (!res.headersSent) json(res, { error: status === 500 ? 'Не удалось сохранить или прочитать данные кабинета.' : error.message }, status);
  }
});

server.on('error', error => {
  if (error.code === 'EADDRINUSE') console.error('Порт 8844 занят. Если кабинет уже запущен, откройте ' + address);
  else console.error(error);
  process.exitCode = 1;
});

async function start() {
  await fs.mkdir(photos, { recursive: true, mode: 0o700 });
  try { state = JSON.parse(await fs.readFile(database, 'utf8')); }
  catch (error) { if (error.code !== 'ENOENT') throw error; state = empty(); }
  const host = localOnly ? loopback : '0.0.0.0';
  server.listen(port, host, () => {
    console.log('Кабинет ОГЭ: ' + address);
    if (host !== loopback) for (const ip of lan) console.log('Для телефона или iPad в той же сети: http://' + ip + ':' + port);
    console.log('Чтобы остановить кабинет, закройте это окно.');
    if (process.platform === 'win32' && process.argv.includes('--open')) {
      spawn('rundll32.exe', ['url.dll,FileProtocolHandler', address], { windowsHide: true, detached: true, stdio: 'ignore' }).unref();
    }
  });
}
start().catch(error => { console.error(error); process.exitCode = 1; });

