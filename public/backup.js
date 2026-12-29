/* 전체 백업 파일(.zip) 만들기·읽기
   - 사진·영상은 이미 압축된 파일이라 다시 압축하지 않고 그대로 담음(STORE 방식). 그래서 빠르고, 일반 압축 프로그램으로도 열 수 있음
   - 이 앱이 만든 백업 파일만 읽음 (압축 방식 STORE) */
(function () {
  'use strict';
  const T = new Uint32Array(256);
  for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; T[n] = c >>> 0; }
  function crc32(u8, crc = 0) {
    crc = ~crc >>> 0;
    for (let i = 0; i < u8.length; i++) crc = T[(crc ^ u8[i]) & 0xff] ^ (crc >>> 8);
    return ~crc >>> 0;
  }
  const enc = new TextEncoder();
  // 날짜·시각을 zip 형식(DOS 시간)으로
  function dosTime(d) {
    return {
      time: (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1),
      date: ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate(),
    };
  }

  // entries: [{ name, blob }] → zip Blob. onProgress(완료 수, 전체 수, 처리한 바이트)
  async function makeZip(entries, onProgress = () => {}, isCancelled = () => false) {
    const parts = [], central = [];
    let offset = 0, bytes = 0;
    const { time, date } = dosTime(new Date());
    for (let i = 0; i < entries.length; i++) {
      if (isCancelled()) throw new Error('CANCEL');
      const e = entries[i];
      const name = enc.encode(e.name);
      const data = new Uint8Array(await e.blob.arrayBuffer());
      const crc = crc32(data), size = data.length;
      const lh = new DataView(new ArrayBuffer(30));
      lh.setUint32(0, 0x04034b50, true); lh.setUint16(4, 20, true); lh.setUint16(6, 0x0800, true); // UTF-8 이름
      lh.setUint16(8, 0, true); lh.setUint16(10, time, true); lh.setUint16(12, date, true);
      lh.setUint32(14, crc, true); lh.setUint32(18, size, true); lh.setUint32(22, size, true);
      lh.setUint16(26, name.length, true); lh.setUint16(28, 0, true);
      parts.push(lh.buffer, name, e.blob);
      const ch = new DataView(new ArrayBuffer(46));
      ch.setUint32(0, 0x02014b50, true); ch.setUint16(4, 20, true); ch.setUint16(6, 20, true); ch.setUint16(8, 0x0800, true);
      ch.setUint16(10, 0, true); ch.setUint16(12, time, true); ch.setUint16(14, date, true);
      ch.setUint32(16, crc, true); ch.setUint32(20, size, true); ch.setUint32(24, size, true);
      ch.setUint16(28, name.length, true); ch.setUint32(42, offset, true);
      central.push(ch.buffer, name);
      offset += 30 + name.length + size;
      bytes += size;
      onProgress(i + 1, entries.length, bytes);
    }
    const cdSize = central.reduce((a, x) => a + (x.byteLength || x.length), 0);
    const end = new DataView(new ArrayBuffer(22));
    end.setUint32(0, 0x06054b50, true);
    end.setUint16(8, entries.length, true); end.setUint16(10, entries.length, true);
    end.setUint32(12, cdSize, true); end.setUint32(16, offset, true);
    return new Blob([...parts, ...central, end.buffer], { type: 'application/zip' });
  }

  // zip 파일 → { names: [...], get(name) → Blob } (파일 전체를 메모리에 읽지 않고 필요한 부분만 잘라 읽음)
  async function readZip(file) {
    const tailLen = Math.min(file.size, 22 + 65535);
    const tail = new DataView(await file.slice(file.size - tailLen).arrayBuffer());
    let eo = -1;
    for (let i = tailLen - 22; i >= 0; i--) if (tail.getUint32(i, true) === 0x06054b50) { eo = i; break; }
    if (eo < 0) throw new Error('NOTZIP');
    const count = tail.getUint16(eo + 10, true), cdSize = tail.getUint32(eo + 12, true), cdOff = tail.getUint32(eo + 16, true);
    const cd = new DataView(await file.slice(cdOff, cdOff + cdSize).arrayBuffer());
    const dec = new TextDecoder();
    const map = new Map();
    let p = 0;
    for (let i = 0; i < count; i++) {
      if (cd.getUint32(p, true) !== 0x02014b50) throw new Error('NOTZIP');
      const method = cd.getUint16(p + 10, true), size = cd.getUint32(p + 20, true);
      const nl = cd.getUint16(p + 28, true), xl = cd.getUint16(p + 30, true), cl = cd.getUint16(p + 32, true);
      const lo = cd.getUint32(p + 42, true);
      const name = dec.decode(new Uint8Array(cd.buffer, cd.byteOffset + p + 46, nl));
      map.set(name, { method, size, lo });
      p += 46 + nl + xl + cl;
    }
    return {
      names: [...map.keys()],
      async get(name) {
        const e = map.get(name);
        if (!e) return null;
        if (e.method !== 0) throw new Error('COMPRESSED'); // 다른 프로그램으로 다시 압축한 파일
        const lh = new DataView(await file.slice(e.lo, e.lo + 30).arrayBuffer());
        const start = e.lo + 30 + lh.getUint16(26, true) + lh.getUint16(28, true);
        return file.slice(start, start + e.size);
      },
    };
  }

  window.SignageBackup = { makeZip, readZip, crc32 };
})();
