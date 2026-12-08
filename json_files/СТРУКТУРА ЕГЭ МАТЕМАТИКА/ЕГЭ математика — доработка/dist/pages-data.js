(() => {
  'use strict';
  const encoder=new TextEncoder(),decoder=new TextDecoder();
  const hex=bytes=>Array.from(bytes,value=>value.toString(16).padStart(2,'0')).join('');
  const b64=bytes=>Array.from({length:Math.ceil(bytes.length/8192)},(_,i)=>
    String.fromCharCode(...bytes.subarray(i*8192,(i+1)*8192))).join('');
  const bytes=value=>Uint8Array.from(atob(value),char=>char.charCodeAt(0));
  const normalize=value=>String(value||'').trim().replace(/[\s-]/g,'').toLowerCase();
  const digest=async value=>new Uint8Array(await crypto.subtle.digest('SHA-256',encoder.encode(value)));
  const lookup=async code=>hex(await digest('ege-part1-pages-id:'+code));
  const cipher=async code=>crypto.subtle.importKey('raw',await digest('ege-part1-pages-key:'+code),'AES-GCM',false,['encrypt','decrypt']);
  const generate=()=>hex(crypto.getRandomValues(new Uint8Array(16))).toUpperCase().match(/.{4}/g).join('-');

  async function seal(code,payload) {
    code=normalize(code);
    const iv=crypto.getRandomValues(new Uint8Array(12));
    const id=await lookup(code);
    const encrypted=await crypto.subtle.encrypt({name:'AES-GCM',iv},await cipher(code),encoder.encode(JSON.stringify(payload)));
    return [id,{iv:btoa(b64(iv)),data:btoa(b64(new Uint8Array(encrypted)))}];
  }
  async function open(index,code) {
    code=normalize(code);
    if(!/^[a-f0-9]{32}$/.test(code))return null;
    const entry=index.pupils[await lookup(code)];
    if(!entry)return null;
    const plain=await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes(entry.iv)},await cipher(code),bytes(entry.data));
    return JSON.parse(decoder.decode(plain));
  }
  window.EGE_PAGES_DATA={generate,seal,open};
})();
