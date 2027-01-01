const TESTS = [
  {key:'float', name:'Floating-Point Calculation', ref:100, duration:60000,
   note:'1.000.000 phép tính mỗi lượt (mỗi phép gồm cộng, nhân, chia, căn bậc hai). 60 giây.'},
  {key:'sort', name:'Array Creation and Sorting', ref:100, duration:60000,
   note:'Sao chép mảng mẫu 50.000 số rồi sắp xếp tăng dần. 60 giây.'},
  {key:'json', name:'JSON Serialization and Parsing', ref:100, duration:60000,
   note:'JSON.stringify rồi JSON.parse 10.000 đối tượng, mỗi đối tượng 5 thuộc tính. 60 giây.'},
  {key:'matrix', name:'Matrix Multiplication', ref:100, duration:60000,
   note:'Nhân hai ma trận 256 × 256 (Float32Array), ghi vào vùng nhớ dùng lại. 60 giây. GFLOP/s chỉ là ước tính (2 × 256³ phép tính mỗi lượt), phụ thuộc thuật toán và trình duyệt.'},
  {key:'string', name:'String Processing', ref:100, duration:60000,
   note:'Văn bản cố định khoảng 1 MB: tìm từ khóa, thay thế và tách token ở mỗi lượt. Số ký tự mỗi giây tính theo độ dài văn bản đầu vào. 60 giây.'},
  {key:'regex', name:'Regular Expression', ref:100, duration:60000, limit:10, groups:['Tìm kiếm', 'Khớp toàn cục', 'Trích xuất nhóm'],
   note:'Văn bản cố định khoảng 1 MB. Ba nhóm chạy riêng, mỗi nhóm 60 giây. Một lượt là chạy cả bộ mẫu của nhóm trên toàn văn bản, MB/giây tính theo dung lượng văn bản. Lượt nào quá 10 giây thì dừng đo.'},
  {key:'gzip', name:'File Compression', ref:100, duration:60000, needs:['CompressionStream', 'DecompressionStream'], groups:['Dữ liệu dễ nén', 'Dữ liệu ít lặp'],
   note:'Nén và giải nén GZIP hai bộ dữ liệu 4 MB, mỗi bộ 60 giây, sau đó đối chiếu checksum. Điểm tính theo thời gian nén cộng giải nén. Kết quả phản ánh API nén của trình duyệt, không phải phép đo CPU thuần túy.'},
  {key:'hash', name:'Hashing Performance', ref:100, duration:60000, needs:['crypto.subtle'], hint:' (Web Crypto chỉ có trên trang HTTPS)',
   note:'SHA-256 qua Web Crypto trên cùng một bộ đệm 1 MB, xong lần này mới tính lần kế tiếp, 60 giây. Trình duyệt có thể dùng mã native hoặc phần cứng, nên đây là hiệu năng hashing qua API, không phải JavaScript thuần.'}
];

function workerMain(){
  function multiply(a, b, out, n) {
    out.fill(0);
    for (let i = 0; i < n; i++) {
      const row = i * n;
      for (let k = 0; k < n; k++) {
        const v = a[row + k], from = k * n;
        for (let j = 0; j < n; j++) out[row + j] += v * b[from + j];
      }
    }
  }
  function makeText() {
    const words = ['data', 'device', 'speed', 'score', 'memory', 'screen', 'mobile', 'browser', 'benchmark', 'string',
      'token', 'search', 'replace', 'value', 'result', 'test', 'phone', 'engine', 'worker', 'the'];
    const parts = [];
    let seed = 192837465, length = 0;
    while (length < 1048576) {
      seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5;
      const n = seed >>> 0;
      const part = words[n % words.length] + (n % 11 === 0 ? '.\n' : ' ');
      parts.push(part);
      length += part.length;
    }
    parts[parts.length - 1] = parts[parts.length - 1].trimEnd();
    return parts.join('');
  }
  function countWord(text, word) {
    let hits = 0;
    for (let at = text.indexOf(word); at !== -1; at = text.indexOf(word, at + word.length)) hits++;
    return hits;
  }
  function makeLog() {
    const names = ['an', 'binh', 'chi', 'dung', 'giang', 'ha', 'khoa', 'lan', 'minh', 'nam'];
    const levels = ['INFO', 'WARN', 'DEBUG', 'ERROR'];
    const lines = [];
    let seed = 135792468, length = 0;
    const next = n => { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; return (seed >>> 0) % n; };
    const two = n => String(n).padStart(2, '0');
    while (length < 1048576) {
      const who = names[next(names.length)];
      const line = `2026-${two(1 + next(12))}-${two(1 + next(28))} ${levels[next(4)]} user=${who}${next(100)} mail=${who}.${next(1000)}@example.com ip=192.168.${next(256)}.${next(256)} url=https://example.org/item/${next(100000)} time=${next(5000)}ms\n`;
      lines.push(line);
      length += line.length;
    }
    lines.push('END zebra-2026\n');
    return lines.join('');
  }
  // Ba nhóm mẫu cố định, không có lượng từ lồng nhau dễ gây backtracking
  const PATTERNS = [
    [/zebra-\d{4}/, /\bFATAL\b[^\n]*code=\d+/, /\d{4}-13-\d{2}/, /user=[a-z]+\d+@/i],
    [/\d{1,3}(?:\.\d{1,3}){3}/g, /https?:\/\/[^\s]+/g, /[a-z]+\.\d+@[a-z]+\.com/g, /\b(?:WARN|ERROR)\b/g],
    [/(\d{4})-(\d{2})-(\d{2})/g, /mail=([a-z]+)\.(\d+)@([a-z.]+)/g, /url=(https?):\/\/([^\/\s]+)\/([a-z]+)\/(\d+)/g, /time=(\d+)ms/g]
  ];
  function runRegex(group, text) {
    let count = 0, sum = 0;
    for (const re of PATTERNS[group]) {
      if (group === 0) {
        const at = text.search(re);
        if (at >= 0) count++;
        sum += at + 1;
        continue;
      }
      re.lastIndex = 0;
      let m;
      while ((m = re.exec(text)) !== null) {
        count++;
        if (group === 1) sum += m.index + m[0].length;
        else for (let i = 1; i < m.length; i++) sum += m[i].length + m[i].charCodeAt(0);
      }
    }
    return {count, sum};
  }
  // Hai bộ dữ liệu 4 MB cố định: bản ghi lặp nhiều và byte giả ngẫu nhiên
  function makeData(noise, SIZE = 4 * 1024 * 1024) {
    let seed = 975318642;
    const next = () => { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; return seed >>> 0; };
    if (noise) {
      const words = new Uint32Array(SIZE / 4);
      for (let i = 0; i < words.length; i++) words[i] = next();
      return new Uint8Array(words.buffer);
    }
    const names = ['device', 'score', 'benchmark', 'memory', 'screen', 'result', 'value', 'engine', 'worker', 'test'];
    const lines = [];
    for (let i = 0, length = 0; length < SIZE; i++) {
      const line = `{"id":${i},"name":"${names[next() % 10]}","status":"${next() % 2 ? 'ok' : 'wait'}","value":${next() % 100}}\n`;
      lines.push(line);
      length += line.length;
    }
    return new TextEncoder().encode(lines.join('')).slice(0, SIZE);
  }
  function hash(bytes) {
    const words = new Uint32Array(bytes.buffer, 0, bytes.length >> 2);
    let h = 0;
    for (let i = 0; i < words.length; i++) h = Math.imul(h ^ words[i], 16777619);
    return h >>> 0;
  }
  async function pipe(input, stream) {
    const writer = stream.writable.getWriter();
    writer.write(input).catch(() => {}); // lỗi (nếu có) được báo qua phía đọc
    writer.close().catch(() => {});
    return new Uint8Array(await new Response(stream.readable).arrayBuffer());
  }
  async function gzipRun(duration, group) {
    const data = makeData(group === 1), want = hash(data);
    let rounds = 0, zip = 0, unzip = 0;
    const start = performance.now();
    let now = start, last = start;
    do {
      const t0 = performance.now();
      const packed = await pipe(data, new CompressionStream('gzip'));
      const t1 = performance.now();
      const back = await pipe(packed, new DecompressionStream('gzip'));
      const t2 = performance.now();
      if (back.length !== data.length || hash(back) !== want) throw new Error('Dữ liệu giải nén không khớp dữ liệu gốc');
      zip += t1 - t0;
      unzip += t2 - t1;
      rounds++;
      now = performance.now();
      const done = now - start >= duration;
      if (done || now - last >= 250) {
        last = now;
        postMessage({rounds, elapsed: now - start, zip, unzip, size: data.length, packed: packed.length, check: want, done});
      }
    } while (now - start < duration);
  }
  async function hashRun(duration) {
    const data = makeData(true, 1024 * 1024); // tạo trước khi tính giờ
    const digest = async () => new Uint32Array(await crypto.subtle.digest('SHA-256', data));
    const first = await digest();
    const hex = [...new Uint8Array(first.buffer, 0, 4)].map(b => b.toString(16).padStart(2, '0')).join('').toUpperCase();
    let rounds = 0, spent = 0, check = 0;
    const start = performance.now();
    let now = start, last = start;
    do {
      const t0 = performance.now();
      const out = await digest();
      now = performance.now();
      if (out[0] !== first[0]) throw new Error('Kết quả SHA-256 thay đổi giữa các lần');
      spent += now - t0;
      check = (check + out[0]) >>> 0;
      rounds++;
      const done = now - start >= duration;
      if (done || now - last >= 250) {
        last = now;
        postMessage({rounds, elapsed: now - start, spent, size: data.length, digest: hex, check, done});
      }
    } while (now - start < duration);
  }
  onmessage = ({data:{test, duration, group}}) => {
    if (test === 'hash') {
      hashRun(duration).catch(e => postMessage({error: e.message}));
      return;
    }
    if (test === 'gzip') {
      gzipRun(duration, group).catch(e => postMessage({error: e.message}));
      return;
    }
    const source = [];
    let seed = 123456789;
    for (let i = 0; i < 50000; i++) {
      seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5;
      source.push((seed >>> 0) / 4294.967296);
    }
    let rounds = 0, create = 0, sort = 0, check = 0, ser = 0, par = 0, size = 0, mul = 0, find = 0, swap = 0, cut = 0, count = 0;
    const objects = test === 'json' ? source.slice(0, 10000).map((v, i) => ({
      id: i, name: 'item-' + i, value: Math.round(v * 100) / 100,
      active: i % 2 === 0, group: 'g' + i % 10
    })) : null;
    const N = 256;
    let A, B, C;
    if (test === 'matrix') {
      [A, B, C] = [0, 1, 2].map(() => new Float32Array(N * N));
      for (let i = 0; i < N * N; i++) {
        A[i] = source[i % 50000] / 1e6;
        B[i] = source[(i * 7 + 13) % 50000] / 1e6;
      }
    }
    const text = test === 'string' ? makeText() : test === 'regex' ? makeLog() : '';
    const start = performance.now();
    let now = start, last = start;
    do {
      if (test === 'float') {
        let x = 1 + (rounds % 100) * 0.001, sum = 0;
        for (let i = 1; i <= 1000000; i++) {
          x = Math.sqrt((x + i) * 1.000001 / 1.5);
          sum += x;
        }
        check = (check + sum) % 1e9;
        now = performance.now();
      } else if (test === 'matrix') {
        const t0 = performance.now();
        multiply(A, B, C, N);
        now = performance.now();
        mul += now - t0;
        for (let i = 0; i < N; i++) check = (check + C[i * N + i]) % 1e9;
      } else if (test === 'regex') {
        const out = runRegex(group, text);
        now = performance.now();
        if (rounds && (out.count !== count || out.sum !== check)) throw new Error('Kết quả regex thay đổi giữa các lượt');
        count = out.count;
        check = out.sum;
        size = text.length;
      } else if (test === 'string') {
        const t0 = performance.now();
        const hits = countWord(text, 'benchmark');
        const t1 = performance.now();
        const replaced = text.replaceAll('benchmark', 'measurement');
        const middle = replaced.charCodeAt(replaced.length >> 1); // buộc tạo xong chuỗi kết quả
        const t2 = performance.now();
        const tokens = text.split(/\s+/);
        now = performance.now();
        find += t1 - t0;
        swap += t2 - t1;
        cut += now - t2;
        size = text.length;
        check = (check + hits + replaced.length + middle + tokens.length + tokens[tokens.length >> 1].length) % 1e9;
      } else if (test === 'json') {
        const t0 = performance.now();
        const json = JSON.stringify(objects);
        const t1 = performance.now();
        const parsed = JSON.parse(json);
        now = performance.now();
        ser += t1 - t0;
        par += now - t1;
        size = json.length;
        check = (check + parsed[9999].value + parsed.length + size) % 1e9;
      } else {
        const t0 = performance.now();
        const a = source.slice();
        const t1 = performance.now();
        a.sort((p, q) => p - q);
        now = performance.now();
        create += t1 - t0;
        sort += now - t1;
        check = (check + a[0] + a[25000] + a[49999]) % 1e9;
      }
      rounds++;
      const done = now - start >= duration;
      if (done || now - last >= 250) {
        last = now;
        postMessage({rounds, elapsed: now - start, create, sort, ser, par, size, mul, find, swap, cut, count, check, done});
      }
    } while (now - start < duration);
  };
}

const $ = id => document.getElementById(id);
const cores = navigator.hardwareConcurrency || 4;
const url = URL.createObjectURL(new Blob([`(${workerMain})()`], {type:'text/javascript'}));
const fmt = (n, d = 2) => n.toLocaleString('vi-VN', {maximumFractionDigits: d, minimumFractionDigits: d});
let mode = 'cpu', raf = 0, shapes;
let workers = [], running = false, hidden = false, scores = {};
let dog = 0, groupStats = [], levelRows = [];
const geo = list => Math.pow(list.reduce((p, x) => p * x, 1), 1 / list.length);
const usable = t => !t.needs || t.needs.every(path => path.split('.').reduce((o, k) => o?.[k], globalThis));

$('threads').add(new Option(`Tất cả ${cores} luồng`, cores));
if (cores > 1) $('threads').add(new Option('1 luồng', 1));
$('cards').innerHTML = TESTS.map(t => `<div class="test">
  <div class="head"><h3>${t.name}</h3><span id="${t.key}-time">Chờ chạy</span></div>
  <div class="mute">${t.note}</div>
  <dl id="${t.key}-data"></dl>
</div>`).join('');

function updateTotal() {
  const list = TESTS.filter(usable);
  const done = list.map(t => scores[t.key]).filter(Boolean);
  if (done.length === list.length) $('total').textContent = fmt(geo(done), 0);
}

// Bài có nhiều nhóm: báo cáo riêng từng nhóm, điểm bài là trung bình nhân
function showGroups(test, r, part) {
  const sum = f => r.reduce((s, x) => s + f(x), 0);
  const rounds = sum(x => x.rounds);
  let rate, detail;
  if (test.key === 'gzip') {
    const mb = r[0].size / 1048576;
    rate = sum(x => x.rounds * 1000 / (x.zip + x.unzip));
    detail = [
      ['Tốc độ nén', fmt(sum(x => x.rounds * mb * 1000 / x.zip)) + ' MB/s'],
      ['Tốc độ giải nén', fmt(sum(x => x.rounds * mb * 1000 / x.unzip)) + ' MB/s'],
      ['TB nén mỗi lượt, mỗi luồng', fmt(sum(x => x.zip) / rounds) + ' ms'],
      ['TB giải nén mỗi lượt, mỗi luồng', fmt(sum(x => x.unzip) / rounds) + ' ms'],
      ['Tỷ lệ nén (sau / trước)', fmt(r[0].packed / r[0].size, 3)],
      ['Checksum khớp dữ liệu gốc', r[0].check.toString(16).toUpperCase()]
    ];
  } else {
    rate = sum(x => x.rounds * 1000 / x.elapsed);
    detail = [
      ['Lượt xử lý mỗi giây', fmt(rate)],
      ['MB mỗi giây', fmt(rate * r[0].size / 1048576)],
      ['TB mỗi lượt, mỗi luồng', fmt(sum(x => x.elapsed) / rounds, 3) + ' ms'],
      ['Số kết quả mỗi lượt', fmt(r[0].count, 0)],
      ['Checksum mỗi lượt', fmt(r[0].check, 0)]
    ];
  }
  const score = rate / test.ref * 1000;
  groupStats[part] = {score, rows: [[test.groups[part], ''], ['Điểm nhóm', fmt(score, 0)], ...detail, ['Tổng số lượt', fmt(rounds, 0)]]};
  const rows = groupStats.flatMap(g => g.rows);
  if (groupStats.length === test.groups.length) {
    scores[test.key] = geo(groupStats.map(g => g.score));
    rows.unshift(['Điểm', fmt(scores[test.key], 0)]);
  }
  fill(test.key + '-data', rows);
  updateTotal();
}

function show(test, results, part) {
  const r = results.filter(Boolean);
  if (!r.length) return;
  if (test.groups) return showGroups(test, r, part);
  const sum = f => r.reduce((s, x) => s + f(x), 0);
  const rounds = sum(x => x.rounds);
  const rate = sum(x => x.rounds * 1000 / x.elapsed);
  const avg = f => sum(f) / rounds;
  scores[test.key] = rate / test.ref * 1000;

  const rows = [['Điểm', fmt(scores[test.key], 0)]];
  if (test.key === 'float') {
    rows.push(
      ['Lượt tính mỗi giây', fmt(rate)],
      ['Calculations per second', fmt(rate * 1e6, 0)],
      ['Thời gian TB mỗi lượt, mỗi luồng', fmt(avg(x => x.elapsed)) + ' ms']);
  } else if (test.key === 'hash') {
    rows.push(
      ['Số lần băm mỗi giây', fmt(rate)],
      ['Thông lượng băm', fmt(rate * r[0].size / 1048576) + ' MB/s'],
      ['TB mỗi lần, mỗi luồng', fmt(sum(x => x.spent) / rounds, 3) + ' ms'],
      ['SHA-256 (8 ký tự đầu)', r[0].digest]);
  } else if (test.key === 'matrix') {
    rows.push(
      ['Phép nhân ma trận mỗi giây', fmt(rate)],
      ['TB mỗi phép nhân, mỗi luồng', fmt(avg(x => x.mul)) + ' ms'],
      ['Hiệu năng ước tính', fmt(rate * 2 * 256 ** 3 / 1e9) + ' GFLOP/s']);
  } else if (test.key === 'string') {
    const f = avg(x => x.find), s = avg(x => x.swap), c = avg(x => x.cut);
    rows.push(
      ['Lượt xử lý mỗi giây', fmt(rate)],
      ['Ký tự xử lý mỗi giây', fmt(rate * r[0].size, 0)],
      ['TB mỗi lượt, mỗi luồng', fmt(f + s + c, 3) + ' ms'],
      ['TB tìm kiếm', fmt(f, 3) + ' ms'],
      ['TB thay thế', fmt(s, 3) + ' ms'],
      ['TB tách token', fmt(c, 3) + ' ms'],
      ['Độ dài văn bản', fmt(r[0].size, 0) + ' ký tự']);
  } else if (test.key === 'json') {
    const a = avg(x => x.ser), b = avg(x => x.par);
    rows.push(
      ['Chu kỳ serialize/parse mỗi giây', fmt(rate)],
      ['TB serialize', fmt(a, 3) + ' ms'],
      ['TB parse', fmt(b, 3) + ' ms'],
      ['TB mỗi chu kỳ, mỗi luồng', fmt(a + b, 3) + ' ms'],
      ['Tỷ trọng serialize / parse', `${fmt(a / (a + b) * 100, 1)}% / ${fmt(b / (a + b) * 100, 1)}%`],
      ['Kích thước chuỗi JSON', fmt(r[0].size / 1024, 1) + ' KB']);
  } else {
    const c = avg(x => x.create), s = avg(x => x.sort);
    rows.push(
      ['Mảng xử lý mỗi giây', fmt(rate)],
      ['TB tạo mảng', fmt(c, 3) + ' ms'],
      ['TB sắp xếp', fmt(s, 3) + ' ms'],
      ['TB tạo và sắp xếp', fmt(c + s, 3) + ' ms'],
      ['Tỷ trọng tạo / sắp xếp', `${fmt(c / (c + s) * 100, 1)}% / ${fmt(s / (c + s) * 100, 1)}%`]);
  }
  rows.push(['Tổng số lượt', fmt(rounds, 0)], ['Checksum', fmt(sum(x => x.check), 3)]);
  $(test.key + '-data').innerHTML = rows.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('');

  updateTotal();
}

function run(test, n, part) {
  const parts = test.groups?.length || 1;
  return new Promise((resolve, reject) => {
    const results = Array(n);
    let finished = 0, quiet = 0;
    // Giới hạn thời gian mỗi lượt: worker im lặng quá lâu (khi tab đang hiện) thì dừng
    clearInterval(dog);
    if (test.limit) dog = setInterval(() => {
      quiet = document.hidden ? 0 : quiet + 1;
      if (quiet >= test.limit) reject(new Error(`Một lượt ${test.name} chạy quá ${test.limit} giây`));
    }, 1000);
    $(test.key + '-time').textContent = 'Đang chạy';
    workers = Array.from({length: n}, (_, i) => {
      const w = new Worker(url);
      w.onerror = e => reject(new Error(e.message || 'Không khởi động được Web Worker'));
      w.onmessage = ({data}) => {
        if (data.error) return reject(new Error(data.error));
        quiet = 0;
        results[i] = data;
        const slowest = Math.min(...Array.from(results, x => x ? x.elapsed : 0));
        $(test.key + '-time').textContent = `Còn ${Math.max(0, Math.ceil(((parts - part) * test.duration - slowest) / 1000))} giây`;
        show(test, results, part);
        progress(test, (part + Math.min(1, slowest / test.duration)) / parts);
        if (data.done) {
          w.terminate();
          if (++finished === n) {
            clearInterval(dog);
            if (part === parts - 1) $(test.key + '-time').textContent = 'Hoàn tất';
            resolve();
          }
        }
      };
      w.postMessage({test: test.key, duration: test.duration, group: part});
      return w;
    });
  });
}

const HOLD_AFTER = 120000; // giữ sáng thêm 2 phút sau khi đo xong để kịp xem điểm
let lock = null, holdUntil = 0, holdTimer = 0;
const wantAwake = () => running || Date.now() < holdUntil;

async function keepAwake() {
  if (lock) return;
  try {
    const next = await navigator.wakeLock.request('screen');
    if (lock || !wantAwake()) return next.release();
    lock = next;
    // Hệ thống tự nhả khóa thì xin lại
    next.addEventListener('release', () => {
      if (lock !== next) return;
      lock = null;
      if (wantAwake() && !document.hidden) keepAwake();
    });
  } catch {
    // Máy từ chối giữ sáng: bỏ qua, benchmark vẫn chạy bình thường
  }
}
function startAwake() {
  clearTimeout(holdTimer);
  holdUntil = 0;
  keepAwake();
}
function letSleep() {
  clearTimeout(holdTimer);
  holdUntil = 0;
  const held = lock;
  lock = null;
  held?.release();
}

function clearStage() {
  for (const c of $('stage').children) c.getContext('webgl2')?.getExtension('WEBGL_lose_context')?.loseContext();
  $('stage').replaceChildren();
}

function stop() {
  workers.forEach(w => w.terminate());
  clearInterval(dog);
  running = false;
  holdUntil = Date.now() + HOLD_AFTER;
  clearTimeout(holdTimer);
  holdTimer = setTimeout(letSleep, HOLD_AFTER);
  cancelAnimationFrame(raf);
  clearStage();
  $('box').close();
}

let runId = 0;
function progress(test, part) {
  const pct = Math.floor((TESTS.indexOf(test) + part) / TESTS.length * 100);
  $('bar').value = pct;
}
function summarize() {
  fill('sum-' + mode, (mode === 'cpu' ? TESTS : GPU_TESTS).map(t => {
    const state = $(t.key + '-time').textContent;
    return [t.name, state === 'Hoàn tất' ? fmt(scores[t.key], 0)
      : state === 'Không khả dụng' ? state : state === 'Chờ chạy' ? 'Chưa đo' : state.startsWith('Đã hủy') ? 'Đã hủy' : 'Lỗi'];
  }));
}
function cancel() {
  runId++;
  stop();
  letSleep();
  for (const t of mode === 'cpu' ? TESTS : GPU_TESTS) if (!['Hoàn tất', 'Không khả dụng'].includes($(t.key + '-time').textContent)) $(t.key + '-time').textContent = 'Đã hủy';
  summarize();
  $('res-' + mode).hidden = false;
  if (mode === 'gpu') {
    $('gpu-status').textContent = 'Đã hủy. Nhấn “Chạy GPU Benchmark” để đo lại từ đầu.';
    return;
  }
  $('total').textContent = '—';
  $('status').textContent = 'Đã hủy. Nhấn “Chạy CPU Benchmark” để đo lại từ đầu.';
}
$('cancel').onclick = cancel;
$('box').addEventListener('close', () => { if (running) cancel(); });
$('start').onclick = async () => {
  const id = ++runId;
  running = true; hidden = document.hidden; scores = {}; groupStats = [];
  mode = 'cpu'; $('res-cpu').hidden = true; $('res-cpu').querySelector('details').open = false; $('box').classList.remove('gpu');
  $('box').showModal();
  startAwake();
  $('total').textContent = '—';
  TESTS.forEach(t => {
    $(t.key + '-data').innerHTML = '';
    $(t.key + '-time').textContent = 'Chờ chạy';
  });
  try {
    for (const [i, t] of TESTS.entries()) {
      if (!usable(t)) {
        $(t.key + '-time').textContent = 'Không khả dụng';
        fill(t.key + '-data', [['Trạng thái', `Trình duyệt không hỗ trợ ${t.needs.join(', ')}${t.hint || ''}`]]);
        continue;
      }
      groupStats = [];
      $('box-name').textContent = t.name;
      $('box-step').textContent = `Bài ${i + 1}/${TESTS.length}`;
      progress(t, 0);
      $('status').textContent = `Đang đo ${t.name}…`;
      for (let g = 0; g < (t.groups?.length || 1); g++) {
        if (t.groups) $('box-step').textContent = `Bài ${i + 1}/${TESTS.length}, ${t.groups[g]}`;
        await run(t, +$('threads').value, g);
        if (id !== runId) return;
      }
    }
    $('status').textContent = hidden
      ? 'Hoàn tất, nhưng tab đã bị ẩn khi đang đo nên điểm có thể thấp hơn thực tế.'
      : 'Hoàn tất. Đây là tổng điểm CPU của bạn.';
    const missing = TESTS.filter(t => !usable(t));
    if (missing.length) $('status').textContent += ` ${missing.map(t => t.name).join(', ')} không khả dụng nên điểm tổng tính trên ${TESTS.length - missing.length} bài, không so được với máy chạy đủ ${TESTS.length} bài.`;
    saveRun('CPU', $('total').textContent, [...TESTS.map(t => [t.name, usable(t) ? fmt(scores[t.key], 0) : 'Không khả dụng']), ['Số luồng', $('threads').value]]);
  } catch (e) {
    $('status').textContent = `Lỗi: ${e.message}. Hãy thử mở bằng Chrome, Edge hoặc Firefox mới.`;
  }
  summarize();
  $('res-cpu').hidden = false;
  stop();
};
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) { if (wantAwake()) keepAwake(); return; }
  if (!running) return;
  if (mode === 'gpu') {
    cancel();
    $('gpu-status').textContent = 'Đã hủy vì tab bị ẩn. Hãy giữ trang này mở khi đo.';
    for (const t of GPU_TESTS) if ($(t.key + '-time').textContent === 'Đã hủy') $(t.key + '-time').textContent = 'Đã hủy vì tab bị ẩn';
  }
  else hidden = true;
});

function makeShapes() {
  let seed = 987654321;
  const rnd = () => { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; return (seed >>> 0) / 4294967296; };
  return Array.from({length: 10000}, (_, i) => {
    const x = rnd() * 1920, y = rnd() * 1080, r = 6 + rnd() * 24;
    const color = `hsl(${rnd() * 360 | 0},75%,${45 + rnd() * 25 | 0}%)`;
    const sides = 3 + (rnd() * 6 | 0), path = new Path2D();
    if (i % 3 === 0) path.arc(x, y, r, 0, Math.PI * 2);
    else if (i % 3 === 1) path.rect(x - r, y - r * 0.6, r * 2, r * 1.2);
    else {
      for (let k = 0; k < sides; k++) {
        const a = k / sides * Math.PI * 2;
        path.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
      }
      path.closePath();
    }
    return {color, path};
  });
}

function canvas2d(canvas) {
  const ctx = canvas.getContext('2d');
  shapes ||= makeShapes();
  return {draw() {
    ctx.clearRect(0, 0, 1920, 1080);
    for (const s of shapes) { ctx.fillStyle = s.color; ctx.fill(s.path); }
  }};
}

const VERTEX = `#version 300 es
void main() {
  vec2 p = vec2(gl_VertexID & 1, gl_VertexID >> 1);
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;
const FRAGMENT = `#version 300 es
precision highp float;
uniform float t;
out vec4 color;
float h(vec2 p) {
  float v = 0.0;
  for (int i = 1; i <= 10; i++) {
    p += 0.4 * vec2(sin(p.y * 1.3 + t), cos(p.x * 1.1 - t * 0.7));
    v += sin(p.x + p.y + float(i)) / float(i);
  }
  return v;
}
void main() {
  vec2 p = (gl_FragCoord.xy - vec2(960.0, 540.0)) / 270.0;
  float a = h(p);
  vec3 n = normalize(vec3(a - h(p + vec2(0.01, 0.0)), a - h(p + vec2(0.0, 0.01)), 0.02));
  float d = max(dot(n, normalize(vec3(cos(t), sin(t), 0.8))), 0.0);
  vec3 c = 0.5 + 0.5 * cos(a + t * 0.3 + vec3(0.0, 2.0, 4.0));
  color = vec4(c * (0.25 + 0.75 * d) + 0.5 * pow(d, 32.0), 1.0);
}`;

function gpuTimer(gl) {
  const ext = gl.getExtension('EXT_disjoint_timer_query_webgl2');
  const pending = [];
  let sum = 0, count = 0;
  return {
    run(measure, draw) {
      while (pending.length && gl.getQueryParameter(pending[0], gl.QUERY_RESULT_AVAILABLE)) {
        const q = pending.shift();
        if (!gl.getParameter(ext.GPU_DISJOINT_EXT)) { sum += gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6; count++; }
        gl.deleteQuery(q);
      }
      const query = ext && measure ? gl.createQuery() : null;
      if (query) gl.beginQuery(ext.TIME_ELAPSED_EXT, query);
      draw();
      if (query) { gl.endQuery(ext.TIME_ELAPSED_EXT); pending.push(query); }
    },
    text: () => !ext ? 'Trình duyệt không hỗ trợ' : count ? fmt(sum / count) + ' ms' : 'Chưa có số đo'
  };
}

function webgl(canvas) {
  const gl = canvas.getContext('webgl2', {antialias: false, powerPreference: 'high-performance'});
  if (!gl) throw new Error('Trình duyệt không hỗ trợ WebGL 2');
  const program = buildProgram(gl, VERTEX, FRAGMENT);
  const time = gl.getUniformLocation(program, 't');
  const timer = gpuTimer(gl);
  return {
    draw(seconds, measure) {
      if (gl.isContextLost()) throw new Error('GPU bị mất ngữ cảnh WebGL');
      timer.run(measure, () => {
        gl.uniform1f(time, seconds);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      });
    },
    gpuTime: timer.text
  };
}

function buildProgram(gl, vertex, fragment, varyings) {
  const program = gl.createProgram();
  for (const [type, code] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, code);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  if (varyings) gl.transformFeedbackVaryings(program, varyings, gl.INTERLEAVED_ATTRIBS);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error('Không biên dịch được shader');
  gl.useProgram(program);
  return program;
}

function textureTest(canvas, render) {
  const gl = canvas.getContext('webgl2', {antialias: false, powerPreference: 'high-performance'});
  if (!gl) throw new Error('Trình duyệt không hỗ trợ WebGL 2');
  const program = buildProgram(gl, `#version 300 es
uniform vec2 cell;
out vec2 uv;
void main() {
  uv = vec2(gl_VertexID & 1, gl_VertexID >> 1);
  gl_Position = vec4((cell + uv * 0.96) * 0.5 - 1.0, 0.0, 1.0);
}`, `#version 300 es
precision mediump float;
uniform sampler2D tex;
in vec2 uv;
out vec4 color;
void main() { color = texture(tex, uv); }`);
  const cell = gl.getUniformLocation(program, 'cell');
  const buffers = Array.from({length: 4}, (_, k) => {
    const data = new Uint8Array(1024 * 1024 * 4);
    for (let y = 0, i = 0; y < 1024; y++) for (let x = 0; x < 1024; x++, i += 4) {
      data[i] = x + k * 64; data[i + 1] = y + k * 64; data[i + 2] = (x ^ y) + k * 32; data[i + 3] = 255;
    }
    return data;
  });
  const textures = Array.from({length: 16}, () => {
    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, 1024, 1024);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    return texture;
  });
  let step = 0, upload = 0, measured = 0;
  const timer = gpuTimer(gl);
  return {
    draw(seconds, measure) {
      if (gl.isContextLost()) throw new Error('GPU bị mất ngữ cảnh WebGL');
      timer.run(measure, () => {
        const t0 = performance.now();
        textures.forEach((texture, i) => {
          gl.bindTexture(gl.TEXTURE_2D, texture);
          gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 1024, 1024, gl.RGBA, gl.UNSIGNED_BYTE, buffers[(step + i) % 4]);
        });
        if (measure) { upload += performance.now() - t0; measured++; }
        gl.clear(gl.COLOR_BUFFER_BIT);
        if (render) textures.forEach((texture, i) => {
          gl.bindTexture(gl.TEXTURE_2D, texture);
          gl.uniform2f(cell, i % 4, i >> 2);
          gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        });
      });
      step++;
    },
    gpuTime: timer.text,
    extra: elapsed => [
      ['TB mỗi lần gọi texSubImage2D', fmt(upload / measured / 16, 3) + ' ms'],
      ['TB upload mỗi khung hình (16 lần)', fmt(upload / measured) + ' ms'],
      ['Thông lượng theo thời gian gọi (ước tính)', upload ? fmt(measured * 64 / (upload / 1000), 0) + ' MB/s' : 'Chưa đo được'],
      ['Dữ liệu gửi mỗi giây (ước tính)', fmt(measured * 64 / (elapsed / 1000), 0) + ' MB/s']
    ]
  };
}

const PARTICLES = 100000;

function particles(canvas) {
  const gl = canvas.getContext('webgl2', {antialias: false, powerPreference: 'high-performance'});
  if (!gl) throw new Error('Trình duyệt không hỗ trợ WebGL 2');
  // Cập nhật vị trí và vận tốc trên GPU, chạm biên thì bật lại
  const update = buildProgram(gl, `#version 300 es
layout(location = 0) in vec2 pos;
layout(location = 1) in vec2 vel;
uniform float dt;
out vec2 outPos;
out vec2 outVel;
void main() {
  vec2 p = pos + vel * dt;
  vec2 hit = step(vec2(1.0), abs(p));
  outVel = mix(vel, -sign(p) * abs(vel), hit);
  outPos = mix(p, sign(p) * 2.0 - p, hit);
}`, `#version 300 es
precision mediump float;
out vec4 color;
void main() { color = vec4(0.0); }`, ['outPos', 'outVel']);
  const render = buildProgram(gl, `#version 300 es
layout(location = 0) in vec2 pos;
out vec3 tint;
void main() {
  gl_Position = vec4(pos, 0.0, 1.0);
  gl_PointSize = 3.0;
  tint = 0.55 + 0.45 * cos(6.2832 * (fract(float(gl_VertexID) * 0.618034) + vec3(0.0, 0.33, 0.67)));
}`, `#version 300 es
precision mediump float;
in vec3 tint;
out vec4 color;
void main() { color = vec4(tint, 1.0); }`);

  // Trạng thái ban đầu giống nhau trên mọi thiết bị
  let seed = 246813579;
  const rnd = () => { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; return (seed >>> 0) / 4294967296; };
  const data = new Float32Array(PARTICLES * 4);
  for (let i = 0; i < data.length; i += 4) {
    const angle = rnd() * Math.PI * 2, speed = 0.1 + rnd() * 0.4;
    data[i] = rnd() * 2 - 1;
    data[i + 1] = rnd() * 2 - 1;
    data[i + 2] = Math.cos(angle) * speed;
    data[i + 3] = Math.sin(angle) * speed;
  }
  const buffers = [], vaos = [];
  for (let k = 0; k < 2; k++) {
    buffers[k] = gl.createBuffer();
    vaos[k] = gl.createVertexArray();
    gl.bindVertexArray(vaos[k]);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffers[k]);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_COPY);
    for (let a = 0; a < 2; a++) {
      gl.enableVertexAttribArray(a);
      gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 16, a * 8);
    }
  }
  gl.bindVertexArray(null);
  gl.bindBuffer(gl.ARRAY_BUFFER, null);
  const feedback = gl.createTransformFeedback();
  const dtAt = gl.getUniformLocation(update, 'dt');
  const timer = gpuTimer(gl);
  let current = 0, last;
  gl.clearColor(0.02, 0.03, 0.08, 1);
  return {
    draw(seconds, measure) {
      if (gl.isContextLost()) throw new Error('GPU bị mất ngữ cảnh WebGL');
      const dt = last === undefined ? 0 : Math.min(0.05, seconds - last);
      last = seconds;
      timer.run(measure, () => {
        gl.useProgram(update);
        gl.uniform1f(dtAt, dt);
        gl.bindVertexArray(vaos[current]);
        gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, feedback);
        gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, buffers[1 - current]);
        gl.enable(gl.RASTERIZER_DISCARD);
        gl.beginTransformFeedback(gl.POINTS);
        gl.drawArrays(gl.POINTS, 0, PARTICLES);
        gl.endTransformFeedback();
        gl.disable(gl.RASTERIZER_DISCARD);
        gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, null);
        gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, null);
        current = 1 - current;
        gl.useProgram(render);
        gl.bindVertexArray(vaos[current]);
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.drawArrays(gl.POINTS, 0, PARTICLES);
      });
    },
    gpuTime: timer.text,
    extra: () => [['Số hạt (cố định)', fmt(PARTICLES, 0)]]
  };
}

const LAYERS = 16;

function fillRate(canvas) {
  const gl = canvas.getContext('webgl2', {antialias: false, depth: false, powerPreference: 'high-performance'});
  if (!gl) throw new Error('Trình duyệt không hỗ trợ WebGL 2');
  // Mỗi instance là một hình chữ nhật phủ kín 1920 × 1080
  buildProgram(gl, `#version 300 es
out vec3 tint;
void main() {
  vec2 p = vec2(gl_VertexID & 1, gl_VertexID >> 1);
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
  tint = 0.5 + 0.5 * cos(6.2832 * (float(gl_InstanceID) / 16.0 + vec3(0.0, 0.33, 0.67)));
}`, `#version 300 es
precision mediump float;
in vec3 tint;
out vec4 color;
void main() { color = vec4(tint, 0.15); }`);
  gl.disable(gl.DEPTH_TEST);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
  const timer = gpuTimer(gl);
  return {
    draw(seconds, measure) {
      if (gl.isContextLost()) throw new Error('GPU bị mất ngữ cảnh WebGL');
      timer.run(measure, () => {
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, LAYERS);
      });
    },
    gpuTime: timer.text,
    extra: (elapsed, frames) => [
      ['Số lớp phủ toàn màn hình', String(LAYERS)],
      ['Pixel xử lý mỗi giây (ước tính)', fmt(1920 * 1080 * LAYERS * frames / elapsed / 1e6) + ' Gpixel/s']
    ]
  };
}

// Số vòng lặp là hằng số biên dịch; màu đầu ra phụ thuộc mọi vòng nên phép tính không bị loại bỏ
const aluShader = loops => `#version 300 es
precision highp float;
uniform float seed;
out vec4 color;
void main() {
  vec4 v = vec4(gl_FragCoord.xy / vec2(1920.0, 1080.0), seed, 1.0);
  for (int i = 0; i < ${loops}; i++) {
    v = fract(v * v.yzwx * 1.7 + v.zwxy * 1.3 + vec4(0.11, 0.23, 0.37, 0.41));
  }
  color = vec4(v.xyz, 1.0);
}`;

function alu(canvas, loops) {
  const gl = canvas.getContext('webgl2', {antialias: false, powerPreference: 'high-performance'});
  if (!gl) throw new Error('Trình duyệt không hỗ trợ WebGL 2');
  const program = buildProgram(gl, VERTEX, aluShader(loops));
  const seed = gl.getUniformLocation(program, 'seed');
  const timer = gpuTimer(gl);
  return {
    draw(seconds, measure) {
      if (gl.isContextLost()) throw new Error('GPU bị mất ngữ cảnh WebGL');
      timer.run(measure, () => {
        gl.uniform1f(seed, seconds % 1);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      });
    },
    gpuTime: timer.text
  };
}

// Hai chế độ dùng chung một shader, chỉ khác tọa độ lấy mẫu; mỗi mẫu một tọa độ riêng
const SAMPLE_SHADER = `#version 300 es
precision highp float;
uniform sampler2D t0, t1, t2, t3;
uniform float spread, shift;
uniform vec2 jump;
out vec4 color;
void main() {
  vec2 base = gl_FragCoord.xy / 2048.0 * spread + shift;
  vec4 sum = vec4(0.0);
  for (int i = 0; i < 8; i++) {
    vec2 at = base + jump * float(i);
    sum += texture(t0, at) + texture(t1, at) + texture(t2, at) + texture(t3, at);
  }
  color = vec4(sum.rgb / 32.0, 1.0);
}`;

function sampling(canvas, scattered) {
  const gl = canvas.getContext('webgl2', {antialias: false, powerPreference: 'high-performance'});
  if (!gl) throw new Error('Trình duyệt không hỗ trợ WebGL 2');
  const program = buildProgram(gl, VERTEX, SAMPLE_SHADER);
  // Tạo và upload texture ở đây, trước khi bắt đầu tính giờ
  const words = new Uint32Array(2048 * 2048);
  let seed = 1357924680;
  for (let unit = 0; unit < 4; unit++) {
    for (let i = 0; i < words.length; i++) {
      seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5;
      words[i] = seed;
    }
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, 2048, 2048);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 2048, 2048, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(words.buffer));
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.uniform1i(gl.getUniformLocation(program, 't' + unit), unit);
  }
  if (gl.getError() !== gl.NO_ERROR) throw new Error('Không tạo được texture, có thể GPU không đủ bộ nhớ');
  gl.uniform1f(gl.getUniformLocation(program, 'spread'), scattered ? 37 : 1);
  gl.uniform2f(gl.getUniformLocation(program, 'jump'), scattered ? 0.137 : 1 / 2048, scattered ? 0.293 : 0);
  const shift = gl.getUniformLocation(program, 'shift');
  const timer = gpuTimer(gl);
  return {
    draw(seconds, measure) {
      if (gl.isContextLost()) throw new Error('GPU bị mất ngữ cảnh WebGL');
      timer.run(measure, () => {
        gl.uniform1f(shift, seconds * 0.05 % 1);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      });
    },
    gpuTime: timer.text,
    extra: () => [['Lần lấy mẫu mỗi pixel', '32 (4 texture × 8)']]
  };
}

const GPU_TESTS = [
  {key: 'gpu', name: 'Canvas 2D Shape Rendering', make: canvas2d},
  {key: 'gl', name: 'WebGL 2 Shader Rendering', make: webgl},
  {key: 'tex', name: 'Texture Upload and Rendering', make: textureTest, levels: [false, true], labels: ['Chỉ upload', 'Upload + render'], unit: 'chế độ này', duration: 60000},
  {key: 'particle', name: 'Particle Simulation', make: particles, show: true},
  {key: 'fill', name: 'GPU Fill Rate', make: fillRate},
  {key: 'alu', name: 'Shader Arithmetic / ALU', make: alu, levels: [32, 64, 128], labels: ['32 vòng lặp', '64 vòng lặp', '128 vòng lặp'], unit: 'mức này', duration: 60000},
  {key: 'sample', name: 'Texture Sampling', make: sampling, levels: [false, true], labels: ['Lấy mẫu lân cận', 'Lấy mẫu phân tán'], unit: 'chế độ này', duration: 60000}
];

function runGpu(test, index, id, part) {
  const parts = test.levels?.length || 1, label = test.labels?.[part];
  return new Promise((resolve, reject) => {
    const canvas = Object.assign(document.createElement('canvas'), {width: 1920, height: 1080});
    if (test.show) canvas.className = 'show';
    clearStage();
    $('stage').append(canvas);
    const renderer = test.make(canvas, test.levels?.[part]), length = test.duration || 60000, warmup = 1000;
    let begin, start, prev, secStart, lastUi = 0, frames = 0, secFrames = 0, worst = 0, min = Infinity;
    $(test.key + '-time').textContent = 'Đang chạy';

    function frame(now) {
      if (id !== runId) return;
      try { renderer.draw(now / 1000, start !== undefined); } catch (e) { return reject(e); }
      begin ??= now;
      if (start === undefined) {
        if (now - begin >= warmup) start = prev = secStart = now;
      } else {
        worst = Math.max(worst, now - prev); prev = now; frames++; secFrames++;
        if (now - secStart >= 1000) {
          min = Math.min(min, secFrames * 1000 / (now - secStart));
          secStart = now; secFrames = 0;
        }
      }
      const elapsed = start === undefined ? 0 : now - start;
      const done = elapsed >= length;
      if (frames && (done || now - lastUi >= 250)) {
        lastUi = now;
        const fps = frames * 1000 / elapsed;
        const pct = Math.floor((index + (part + Math.min(1, elapsed / length)) / parts) / GPU_TESTS.length * 100);
        $('bar').value = pct;
        $('box-step').textContent = `Bài ${index + 1}/${GPU_TESTS.length}, ${label ? label + ', ' : ''}${fmt(fps, 1)} FPS`;
        $(test.key + '-time').textContent = done && part === parts - 1 ? 'Hoàn tất' : `Còn ${Math.ceil(((parts - part) * length - elapsed) / 1000)} giây`;
        const rows = [
          ['Điểm', fmt(fps / 60 * 1000, 0)],
          ['FPS trung bình', fmt(fps, 1)],
          ['FPS thấp nhất (theo từng giây)', min === Infinity ? '—' : fmt(min, 1)],
          ['Frame Time trung bình', fmt(elapsed / frames) + ' ms'],
          ['Frame Time chậm nhất', fmt(worst) + ' ms'],
          ['Tổng số khung hình', fmt(frames, 0)]
        ];
        if (renderer.gpuTime) rows.push(['GPU Time trung bình', renderer.gpuTime()]);
        if (renderer.extra) rows.push(...renderer.extra(elapsed, frames));
        if (test.levels) {
          rows[0][0] = 'Điểm ' + test.unit;
          levelRows[part] = [[label, ''], ...rows];
          fill(test.key + '-data', levelRows.slice(0, part + 1).flat());
        } else fill(test.key + '-data', rows);
        if (done) return resolve(fps / 60 * 1000);
      }
      raf = requestAnimationFrame(frame);
    }
    raf = requestAnimationFrame(frame);
  });
}

$('gpu-start').onclick = async () => {
  const id = ++runId;
  mode = 'gpu'; running = true; scores = {}; $('res-gpu').hidden = true; $('res-gpu').querySelector('details').open = false;
  $('gpu-status').textContent = '';
  $('bar').value = 0;
  $('gpu-total').textContent = '—';
  for (const t of GPU_TESTS) { $(t.key + '-time').textContent = 'Chờ chạy'; fill(t.key + '-data', []); }
  $('box').classList.add('gpu');
  $('box').showModal();
  startAwake();
  for (const [i, test] of GPU_TESTS.entries()) {
    $('box-name').textContent = test.name;
    $('box-step').textContent = `Bài ${i + 1}/${GPU_TESTS.length}, đang khởi động…`;
    try {
      const got = [];
      levelRows = [];
      for (let p = 0; p < (test.levels?.length || 1); p++) {
        got.push(await runGpu(test, i, id, p));
        if (id !== runId) return;
      }
      scores[test.key] = geo(got);
      if (test.levels) fill(test.key + '-data', [['Điểm', fmt(scores[test.key], 0)], ...levelRows.flat()]);
    } catch (e) {
      $(test.key + '-time').textContent = 'Lỗi: ' + e.message;
      $('gpu-status').textContent = `Lỗi ở bài ${test.name}: ${e.message}.`;
      summarize();
      $('res-gpu').hidden = false;
      return stop();
    }
    if (id !== runId) return;
  }
  const results = GPU_TESTS.map(t => scores[t.key]);
  $('gpu-total').textContent = fmt(geo(results), 0);
  $('gpu-status').textContent = 'Hoàn tất. Đây là tổng điểm GPU của bạn.';
  summarize();
  $('res-gpu').hidden = false;
  saveRun('GPU', $('gpu-total').textContent, GPU_TESTS.map(t => [t.name, fmt(scores[t.key], 0)]));
  stop();
};

let tab = 'cpu';
for (const name of ['cpu', 'gpu']) $('tab-' + name).onclick = () => {
  tab = name;
  for (const n of ['cpu', 'gpu']) {
    $('panel-' + n).hidden = n !== name;
    $('tab-' + n).setAttribute('aria-selected', n === name);
  }
  if (!$('view-history').hidden) renderRuns();
};

function fill(target, list) {
  (typeof target === 'string' ? $(target) : target).replaceChildren(...list.flatMap(([k, v]) => [['dt', k], ['dd', v]].map(([tag, text]) =>
    Object.assign(document.createElement(tag), {textContent: text, className: v === '' ? 'sub' : ''}))));
}
(async () => {
  const ua = navigator.userAgent;
  let [, version, model] = ua.match(/Android ([\d.]+); ([^;)]+)/) || [];
  if (model === 'K') version = model = '';
  try {
    const d = await navigator.userAgentData.getHighEntropyValues(['model', 'platformVersion']);
    model = d.model || model;
    if (d.platform === 'Android') version = d.platformVersion.split('.')[0] || version;
  } catch {}
  const os = version ? 'Android ' + version : /Android/.test(ua) ? 'Android' : /Windows/.test(ua) ? 'Windows'
    : /iPhone|iPad/.test(ua) ? 'iOS' : /Mac/.test(ua) ? 'macOS' : 'Không rõ';
  const gl = document.createElement('canvas').getContext('webgl');
  const ext = gl && gl.getExtension('WEBGL_debug_renderer_info');
  const gpu = gl ? gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER) : 'Không đọc được';
  const base = [['Model', model ? model.split(' Build')[0] : 'Không đọc được'], ['Hệ điều hành', os]];
  fill('dev-cpu', [...base, ['Số luồng CPU', String(cores)],
    ['RAM (trình duyệt báo)', navigator.deviceMemory ? `Khoảng ${navigator.deviceMemory} GB` : 'Không đọc được']]);
  fill('dev-gpu', [...base, ['GPU', gpu],
    ['Màn hình', `${Math.round(screen.width * devicePixelRatio)} × ${Math.round(screen.height * devicePixelRatio)}`]]);
})();

const STORE = 'ultimate-mark-history';
let runs = [], armed = false;
try { runs = JSON.parse(localStorage.getItem(STORE)) || []; } catch {}
if (!Array.isArray(runs)) runs = [];
function storeRuns() { try { localStorage.setItem(STORE, JSON.stringify(runs)); } catch {} }
function saveRun(type, score, rows) {
  runs = [{type, score, rows, when: new Date().toLocaleString('vi-VN')}, ...runs].slice(0, 50);
  storeRuns();
}
function runCard(r) {
  const card = document.createElement('section');
  const list = document.createElement('dl');
  card.append(
    Object.assign(document.createElement('h2'), {textContent: `Điểm ${r.type}: ${r.score}`}),
    Object.assign(document.createElement('p'), {textContent: r.when}),
    list);
  fill(list, r.rows);
  return card;
}
function renderRuns() {
  const type = tab.toUpperCase();
  const list = runs.filter(r => r.type === type);
  armed = false;
  $('clear').textContent = `Xóa lịch sử ${type}`;
  $('clear-row').hidden = !list.length;
  $('empty').hidden = list.length > 0;
  $('runs').replaceChildren(...list.map(runCard));
}
function showView(name) {
  const bench = name === 'Benchmarks';
  $('view-bench').hidden = !bench;
  $('view-history').hidden = bench;
  $('title').textContent = name;
  for (const n of ['Benchmarks', 'History']) $('go-' + n).setAttribute('aria-current', n === name ? 'page' : 'false');
  if (!bench) renderRuns();
  $('drawer').close();
  scrollTo(0, 0);
}
$('menu').onclick = () => $('drawer').showModal();
$('drawer').onclick = e => { if (e.target === $('drawer')) $('drawer').close(); };
$('go-Benchmarks').onclick = () => showView('Benchmarks');
$('go-History').onclick = () => showView('History');
$('clear').onclick = () => {
  if (!armed) { armed = true; $('clear').textContent = 'Nhấn lần nữa để xóa'; return; }
  runs = runs.filter(r => r.type !== tab.toUpperCase()); storeRuns(); renderRuns();
};
