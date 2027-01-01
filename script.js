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
   note:'Văn bản cố định khoảng 1 MB: tìm từ khóa, thay thế và tách token ở mỗi lượt. Số ký tự mỗi giây tính theo độ dài văn bản đầu vào. 60 giây.'}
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
  onmessage = ({data:{test, duration}}) => {
    const source = [];
    let seed = 123456789;
    for (let i = 0; i < 50000; i++) {
      seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5;
      source.push((seed >>> 0) / 4294.967296);
    }
    let rounds = 0, create = 0, sort = 0, check = 0, ser = 0, par = 0, size = 0, mul = 0, find = 0, swap = 0, cut = 0;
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
    const text = test === 'string' ? makeText() : '';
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
        postMessage({rounds, elapsed: now - start, create, sort, ser, par, size, mul, find, swap, cut, check, done});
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

$('threads').add(new Option(`Tất cả ${cores} luồng`, cores));
if (cores > 1) $('threads').add(new Option('1 luồng', 1));
$('cards').innerHTML = TESTS.map(t => `<div class="test">
  <div class="head"><h3>${t.name}</h3><span id="${t.key}-time">Chờ chạy</span></div>
  <div class="mute">${t.note}</div>
  <dl id="${t.key}-data"></dl>
</div>`).join('');

function show(test, results) {
  const r = results.filter(Boolean);
  if (!r.length) return;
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

  const done = TESTS.map(t => scores[t.key]).filter(Boolean);
  if (done.length === TESTS.length) $('total').textContent = fmt(Math.pow(done.reduce((p, x) => p * x, 1), 1 / done.length), 0);
}

function run(test, n) {
  return new Promise((resolve, reject) => {
    const results = Array(n);
    let finished = 0;
    $(test.key + '-time').textContent = 'Đang chạy';
    workers = Array.from({length: n}, (_, i) => {
      const w = new Worker(url);
      w.onerror = e => reject(new Error(e.message || 'Không khởi động được Web Worker'));
      w.onmessage = ({data}) => {
        results[i] = data;
        const slowest = Math.min(...Array.from(results, x => x ? x.elapsed : 0));
        $(test.key + '-time').textContent = `Còn ${Math.max(0, Math.ceil((test.duration - slowest) / 1000))} giây`;
        show(test, results);
        progress(test, Math.min(1, slowest / test.duration));
        if (data.done) {
          w.terminate();
          if (++finished === n) {
            $(test.key + '-time').textContent = 'Hoàn tất';
            resolve();
          }
        }
      };
      w.postMessage({test: test.key, duration: test.duration});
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
    $('awake').textContent = '☀ Màn hình đang được giữ sáng';
  } catch {
    if (wantAwake() && !document.hidden) $('awake').textContent = 'Không giữ được màn hình sáng. Hãy tắt tiết kiệm pin hoặc chỉnh thời gian tắt màn hình lên 10 phút.';
  }
}
function startAwake() {
  clearTimeout(holdTimer);
  holdUntil = 0;
  if (!lock) $('awake').textContent = '';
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
  $('pct').textContent = pct + '%';
}
function summarize() {
  fill('sum-' + mode, (mode === 'cpu' ? TESTS : GPU_TESTS).map(t => {
    const state = $(t.key + '-time').textContent;
    return [t.name, state === 'Hoàn tất' ? fmt(scores[t.key], 0)
      : state === 'Chờ chạy' ? 'Chưa đo' : state.startsWith('Đã hủy') ? 'Đã hủy' : 'Lỗi'];
  }));
}
function cancel() {
  runId++;
  stop();
  letSleep();
  for (const t of mode === 'cpu' ? TESTS : GPU_TESTS) if ($(t.key + '-time').textContent !== 'Hoàn tất') $(t.key + '-time').textContent = 'Đã hủy';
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
  running = true; hidden = document.hidden; scores = {};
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
      $('box-name').textContent = t.name;
      $('box-step').textContent = `Bài ${i + 1}/${TESTS.length}`;
      progress(t, 0);
      $('status').textContent = `Đang đo ${t.name}…`;
      await run(t, +$('threads').value);
      if (id !== runId) return;
    }
    $('status').textContent = hidden
      ? 'Hoàn tất, nhưng tab đã bị ẩn khi đang đo nên điểm có thể thấp hơn thực tế.'
      : 'Hoàn tất. Đây là tổng điểm CPU của bạn.';
    saveRun('CPU', $('total').textContent, [...TESTS.map(t => [t.name, fmt(scores[t.key], 0)]), ['Số luồng', $('threads').value]]);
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

function textureTest(canvas) {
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
  return {
    draw(seconds, measure) {
      if (gl.isContextLost()) throw new Error('GPU bị mất ngữ cảnh WebGL');
      const t0 = performance.now();
      textures.forEach((texture, i) => {
        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 1024, 1024, gl.RGBA, gl.UNSIGNED_BYTE, buffers[(step + i) % 4]);
      });
      if (measure) { upload += performance.now() - t0; measured++; }
      gl.clear(gl.COLOR_BUFFER_BIT);
      textures.forEach((texture, i) => {
        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.uniform2f(cell, i % 4, i >> 2);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      });
      step++;
    },
    extra: elapsed => [
      ['TB mỗi lần gọi texSubImage2D', fmt(upload / measured / 16, 3) + ' ms'],
      ['TB upload mỗi khung hình (16 lần)', fmt(upload / measured) + ' ms'],
      ['Dữ liệu upload ước tính', fmt(measured * 64 / (elapsed / 1000), 0) + ' MB/s']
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

const GPU_TESTS = [
  {key: 'gpu', name: 'Canvas 2D Shape Rendering', make: canvas2d},
  {key: 'gl', name: 'WebGL 2 Shader Rendering', make: webgl},
  {key: 'tex', name: 'WebGL Texture Upload and Rendering', make: textureTest},
  {key: 'particle', name: 'Particle Simulation', make: particles, show: true},
  {key: 'fill', name: 'GPU Fill Rate', make: fillRate}
];

function runGpu(test, index, id) {
  return new Promise((resolve, reject) => {
    const canvas = Object.assign(document.createElement('canvas'), {width: 1920, height: 1080});
    if (test.show) canvas.className = 'show';
    clearStage();
    $('stage').append(canvas);
    const renderer = test.make(canvas), length = 60000, warmup = 1000;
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
        const pct = Math.floor((index + Math.min(1, elapsed / length)) / GPU_TESTS.length * 100);
        $('bar').value = pct; $('pct').textContent = pct + '%';
        $('box-step').textContent = `Bài ${index + 1}/${GPU_TESTS.length}, ${fmt(fps, 1)} FPS`;
        $(test.key + '-time').textContent = done ? 'Hoàn tất' : `Còn ${Math.ceil((length - elapsed) / 1000)} giây`;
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
        fill(test.key + '-data', rows);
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
  $('bar').value = 0; $('pct').textContent = '0%';
  $('gpu-total').textContent = '—';
  for (const t of GPU_TESTS) { $(t.key + '-time').textContent = 'Chờ chạy'; fill(t.key + '-data', []); }
  $('box').classList.add('gpu');
  $('box').showModal();
  startAwake();
  for (const [i, test] of GPU_TESTS.entries()) {
    $('box-name').textContent = test.name;
    $('box-step').textContent = `Bài ${i + 1}/${GPU_TESTS.length}, đang khởi động…`;
    try {
      scores[test.key] = await runGpu(test, i, id);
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
  $('gpu-total').textContent = fmt(Math.pow(results.reduce((p, x) => p * x, 1), 1 / results.length), 0);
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
    Object.assign(document.createElement(tag), {textContent: text}))));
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
