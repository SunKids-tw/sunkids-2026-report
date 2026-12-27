'use strict';
(() => {
  const ITER = 600000;
  const $ = id => document.getElementById(id);
  const form = $('form'), msg = $('msg'), go = $('go'), login = $('login'), report = $('report');
  const linkKey = () => new URLSearchParams(location.hash.slice(1)).get('k') || '';

  // 必須和產生資料時的規則一致
  const normName = s => s.normalize('NFKC').replace(/[\s·．.]/g, '').replace(/姸/g, '妍').toLowerCase();
  const digits = s => s.normalize('NFKC').replace(/\D/g, '');

  const NO_LINK = '這個網址不完整。請從 Sun Kids 傳給您的訊息，重新點開年報連結。';
  if (!linkKey()) msg.textContent = NO_LINK;

  async function lookup(name, last4) {
    const enc = new TextEncoder();
    const base = await crypto.subtle.importKey('raw', enc.encode(`${normName(name)}|${last4}`), 'PBKDF2', false, ['deriveBits']);
    const k = new Uint8Array(await crypto.subtle.deriveBits(
      { name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode(`sunkids-2026|${linkKey()}`), iterations: ITER }, base, 384));
    const id = [...k.slice(0, 16)].map(b => b.toString(16).padStart(2, '0')).join('');
    const res = await fetch(`data/${id[0]}.json`);
    if (!res.ok) throw new Error('network');
    const blob = (await res.json())[id];
    if (!blob) return null;
    const raw = Uint8Array.from(atob(blob), c => c.charCodeAt(0));
    const key = await crypto.subtle.importKey('raw', k.slice(16), 'AES-GCM', false, ['decrypt']);
    const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: raw.slice(0, 12) }, key, raw.slice(12));
    return JSON.parse(new TextDecoder().decode(plain));
  }

  form.addEventListener('submit', async e => {
    e.preventDefault();
    const name = $('name').value, last4 = digits($('last4').value);
    msg.textContent = '';
    if (!linkKey()) { msg.textContent = NO_LINK; return; }
    if (!normName(name)) { msg.textContent = '請輸入學生中文姓名。'; $('name').focus(); return; }
    if (last4.length !== 4) { msg.textContent = '請輸入 4 個數字的手機末 4 碼。'; $('last4').focus(); return; }
    go.disabled = true; go.textContent = '正在打開年報…';
    try {
      const r = await lookup(name, last4);
      if (r) { form.reset(); show(r); }
      else msg.textContent = '找不到這份年報。請確認姓名和 17FIT 上的一樣，並使用當初登記的手機號碼；還是找不到，請私訊 Sun Kids 小編。';
    } catch {
      msg.textContent = '年報沒有順利打開。請檢查網路後再試一次。';
    }
    go.disabled = false; go.textContent = '查看年報';
  });

  // ---- 畫面 ----
  const NS = 'http://www.w3.org/2000/svg';
  const el = (tag, cls, ...kids) => { const n = document.createElement(tag); if (cls) n.className = cls; n.append(...kids); return n; };
  const svg = (tag, at, ...kids) => { const n = document.createElementNS(NS, tag); for (const k in at) n.setAttribute(k, at[k]); n.append(...kids); return n; };

  // Logo 的太陽：圓臉＋12 片圓角光芒
  function sun(color, center) {
    const s = svg('svg', { viewBox: '0 0 100 100', 'aria-hidden': 'true' });
    for (let i = 0; i < 12; i++) s.append(svg('rect', { x: 44, y: 3, width: 12, height: 14, rx: 4, fill: color, transform: `rotate(${i * 30} 50 50)` }));
    s.append(svg('circle', { cx: 50, cy: 50, r: 30, fill: color }), ...center);
    return s;
  }
  const face = () => [
    svg('ellipse', { cx: 40, cy: 45, rx: 2.6, ry: 4, fill: '#34383f' }), svg('ellipse', { cx: 60, cy: 45, rx: 2.6, ry: 4, fill: '#34383f' }),
    svg('path', { d: 'M37 56 Q50 68 63 56', fill: 'none', stroke: '#34383f', 'stroke-width': 3, 'stroke-linecap': 'round' })];

  // [中文名稱, 英文小字, 說明]
  const BADGES = {
    full: ['全勤星冠', 'Perfect Year', '12 個月都有來上課'],
    theme: ['奇想之星', 'Theme Master', '參加 5 堂以上主題課'],
    hundred: ['百堂星耀', '100 Club', '全年上滿 100 堂課'],
    one: ['專注之星', 'Focus Star', '完成 50 堂以上一對一'],
    group: ['共學之星', 'Team Star', '參加 20 堂以上團班'],
    v4: ['默契之星', 'Best Teammate', '參加 10 堂以上 1v4'],
    foreign: ['世界之星', 'Global Speaker', '和外師上滿 20 堂課'],
    steady: ['恆光之星', 'Steady Star', '有 6 個月以上來上課'],
    explore: ['探索之星', 'Explorer', '今年參加過主題課'],
    shine: ['初光之星', 'Rising Star', '今年一起學英文'],
  };
  const TYPES = {
    weekend: ['週末學習家', 'Weekend Star', '一半以上的課都在週末。'],
    morning: ['晨光學習家', 'Early Bird', '一半以上的課都在早上。'],
    noon: ['暖陽學習家', 'Sunny Learner', '一半以上的課都在下午。'],
    evening: ['晚霞學習家', 'Sunset Learner', '一半以上的課在傍晚 5 點到晚上 8 點。'],
    night: ['星空學習家', 'Night Owl', '一半以上的課在晚上 8 點以後。'],
    mix: ['自在學習家', 'Free Spirit', '上課時間很彈性，不固定在某個時段。'],
  };

  const en = t => { const e = el('span', 'en', t); e.lang = 'en'; return e; };
  const pic = (src, w, h, cls = '') => { const i = el('img', cls); i.src = `img/${src}.webp?v=4`; i.width = w; i.height = h; i.alt = ''; return i; };
  // 老師照片合併在一張圖，加密資料裡只寫第幾格（每列 8 格）；沒有照片就顯示名字的第一個字母
  function facePic(i, name) {
    const d = el('div', 'face'); d.setAttribute('aria-hidden', 'true');
    if (i >= 0) d.style.backgroundPosition = `${-(i % 8)}em ${-Math.floor(i / 8)}em`;
    else { d.classList.add('none'); d.append(el('span', '', name[0])); }
    return d;
  }
  // 各類課程的百分比，加起來剛好 100
  function shares(list, total) {
    const raw = list.map(c => c / total * 100), p = raw.map(Math.floor);
    const order = raw.map((x, i) => i).sort((a, b) => (raw[b] - p[b]) - (raw[a] - p[a]));
    for (let i = 0, rest = 100 - p.reduce((a, x) => a + x, 0); i < rest; i++) p[order[i]]++;
    return p;
  }
  const pct = (p, c) => (c && !p ? '不到 1%' : `${p}%`);
  const block = (title, ...kids) => el('section', 'block', el('h2', '', title), ...kids);
  const dateText = d => { const [y, m, day] = d.split('-').map(Number); return `${y} 年 ${m} 月 ${day} 日`; };

  function kindRow(name, count, total, share, color, detail) {
    const bar = el('div', 'bar', svg('svg', { viewBox: '0 0 100 10', preserveAspectRatio: 'none', 'aria-hidden': 'true' },
      svg('rect', { x: 0, y: 0, width: count / total * 100, height: 10, fill: color })));
    const li = el('li', '', el('span', 'k', name), el('span', 'v', String(count), el('small', '', '堂'), el('span', 'p', pct(share, count))), bar);
    if (detail) li.append(el('span', 'd', detail));
    return li;
  }

  function clock(t) {
    const [h, m] = t.split(':').map(Number);
    return `${h < 12 ? '早上' : h < 13 ? '中午' : h < 18 ? '下午' : '晚上'} ${h > 12 ? h - 12 : h} 點${m === 30 ? '半' : m ? ` ${m} 分` : ''}`;
  }
  function rhythm(r) {
    const h = r.rh, type = h && TYPES[h.type]; if (!type) return [];
    const list = el('dl', 'rhythm'), add = (k, big, unit, wide) => list.append(el('div', wide ? 'wide' : '', el('dt', '', k), el('dd', '', el('b', '', String(big)), unit)));
    if (h.slot) add('最常上課的時間', `星期${'日一二三四五六'[h.slot[0]]}${clock(h.slot[1])}`, `上了 ${h.slot[2]} 堂`, true);
    if (h.per) add(`平均每${h.per[0]}`, h.per[1], '堂');
    if (h.streak > 1) add('最長連續上課', h.streak, '週');
    if (h.min) add('學習時間', h.min < 60 ? h.min : Math.round(h.min / 60), h.min < 60 ? '分鐘' : '小時');
    if (r.tn) add('一起上課的老師', r.tn, '位');
    if (h.month) add('最認真的月份', `${h.month[0].join('、')} 月`, h.month[0].length > 1 ? `各 ${h.month[1]} 堂` : `${h.month[1]} 堂`, true);
    return [block('我的學習節奏', el('div', 'type', el('p', 'name', type[0]), en(type[1]), el('p', '', type[2])), list)];
  }

  function show(r) {
    const h1 = el('h1', '', r.names.join('、')); h1.tabIndex = -1;
    const top = el('header', 'top', h1, el('p', 'sub', '2026 學習年報'),
      el('p', 'total', '今年上了', el('b', '', String(r.total)), '堂課'),
      el('p', 'since', `第一堂課在 ${dateText(r.first)}`));

    const s = r.split, parts = [s.star && `星際夢想號 ${s.star} 堂`, s.door && `學習任意門 ${s.door} 堂`].filter(Boolean).join('、');
    const sh = shares([r.n.one, r.n.group, r.n.theme, r.n.v4], r.total);
    const kinds = el('ul', 'kinds',
      kindRow('一對一', r.n.one, r.total, sh[0], '#6dd2e6'),
      kindRow('團班', r.n.group, r.total, sh[1], '#b7d63e', parts),
      kindRow('主題課', r.n.theme, r.total, sh[2], '#ff6b94'),
      kindRow('1v4 小班', r.n.v4, r.total, sh[3], '#ffd21a'));

    const tc = r.tc || [];
    const teachers = el('ol', 'teachers', ...r.teacher.map((name, i) => {
      const rank = tc.length ? tc.indexOf(tc[i]) + 1 : i + 1;   // 堂數相同就同名次
      const li = el('li', `r${rank}`, el('span', 'rank', String(rank)), facePic(r.tp?.[i] ?? -1, name), el('div', '', el('b', '', name)));
      if (tc[i]) li.lastChild.append(el('span', '', `${tc[i]} 堂，佔全部的 ${pct(Math.round(tc[i] / r.total * 100), tc[i])}`));
      return li;
    }));

    const suns = el('ul', 'suns', ...r.months.map((c, i) => {
      const li = el('li', '', sun(c ? '#ffd21a' : '#e9e6dc', c ? face() : []), `${i + 1} 月`);
      li.setAttribute('aria-label', `${i + 1} 月 ${c} 堂`); return li;
    }));
    const lit = r.months.filter(Boolean).length;

    const themes = r.themes.length
      ? el('ul', 'themes', ...r.themes.map(t => el('li', '', el('span', 'm', `${t.m} 月`), el('div', '', el('div', 't', t.t), el('div', 'c', t.c.join('、'))))))
      : el('p', 'note', '今年還沒有參加主題課。每個月都有新主題，歡迎來玩！');

    const badges = el('ul', 'badges', ...r.badges.filter(b => BADGES[b]).map(b => {
      const [n, e, d] = BADGES[b]; return el('li', '', pic(`badge-${b}`, 320, 320), el('b', '', n), en(e), el('span', '', d));
    }));

    const back = el('button', '', '查詢另一位學生'); back.type = 'button';
    back.addEventListener('click', () => { report.replaceChildren(); report.hidden = true; login.hidden = false; scrollTo(0, 0); $('name').focus(); });
    const end = el('footer', 'end', pic('bye', 560,509), el('p', 'bye', '謝謝你們的 2026，明年見！'),
      el('p', 'note', '課程統計到 2026 年 12 月 26 日。' + (r.names.length > 1 ? '兄弟姊妹共用同一個帳號，所以這份年報是大家合起來的紀錄。' : '')), back);

    report.replaceChildren(pic('cheer', 1200,675, 'cheer'), top, block('上了哪些課', kinds), ...(r.teacher.length ? [block(r.teacher.length > 1 ? `最常上課的老師前 ${r.teacher.length} 名` : '最常上課的老師', teachers)] : []),
      ...rhythm(r),
      block('每個月的小太陽', suns, el('p', 'note', `有上課的月份會亮起來，今年亮了 ${lit} 個。`)),
      block('參加過的月主題', themes), block('獲得的徽章', badges), end);
    login.hidden = true; report.hidden = false; scrollTo(0, 0); h1.focus({ preventScroll: true });
  }
})();
