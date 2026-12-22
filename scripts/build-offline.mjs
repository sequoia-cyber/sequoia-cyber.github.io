// 把 Vite 产物打包成可在 file:// 下直接打开的离线版本。
// 用法: node scripts/build-offline.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const assetsDir = path.join(root, 'assets');
const entryChunk = 'index-Gl_zSAjQ.js';
const styleFile = 'style-kRuZDqbc.css';

const read = (p) => fs.readFileSync(p, 'utf8');

function exportsOf(code) {
  const m = code.match(/export\{([^}]*)\}/);
  if (!m) return {};
  const map = {};
  for (const part of m[1].split(',')) {
    const p = part.trim();
    if (!p) continue;
    const [local, exported] = p.split(/\s+as\s+/);
    map[exported || local] = local;
  }
  return map;
}

function importsOf(code) {
  const list = [];
  const re = /import\{([^}]*)\}from"\.\/([^"]+)"/g;
  let m;
  while ((m = re.exec(code))) {
    const binds = [];
    for (const part of m[1].split(',')) {
      const p = part.trim();
      if (!p) continue;
      const [imp, local] = p.split(/\s+as\s+/);
      binds.push({ imp, local: local || imp });
    }
    list.push({ file: m[2], binds });
  }
  return list;
}

function stripModuleSyntax(code) {
  return code
    .replace(/import\{[^}]*\}from"\.\/[^"]+";?/g, '')
    .replace(/export\{[^}]*\};?/g, '');
}

// 依赖顺序：无依赖 -> 依赖前者 -> 入口
const fileOrder = ['react-TzwDVrIN.js', 'motion-l6hyIBvP.js', entryChunk];
const modules = fileOrder.map((file) => {
  const code = read(path.join(assetsDir, file));
  return { file, code, exports: exportsOf(code), imports: importsOf(code) };
});

const latinFont = fs.readFileSync(path.join(root, 'fonts', 'fusion-pixel-latin.woff2')).toString('base64');
const cjkFont = fs.readFileSync(path.join(root, 'fonts', 'fusion-pixel-cjk.woff2')).toString('base64');
const latinUrl = `data:font/woff2;base64,${latinFont}`;
const cjkUrl = `data:font/woff2;base64,${cjkFont}`;

const shim = `
(function () {
  var realWin = window;
  var initial = window.__sqInitialPath || '/';
  var state = { pathname: '/', search: '', hash: '' };

  function applyUrl(url) {
    if (!url) return;
    try {
      var u = new URL(String(url), 'http://localhost/');
      state.pathname = u.pathname || '/';
      state.search = u.search || '';
      state.hash = u.hash || '';
    } catch (e) {
      var s = String(url).split('?');
      var h = s[1] ? s[1].split('#') : [''];
      state.pathname = s[0] || '/';
      state.search = s[1] ? '?' + h[0] : '';
      state.hash = h[1] ? '#' + h[1] : '';
    }
  }
  applyUrl(initial);

  var fakeLocation = {
    get pathname() { return state.pathname; },
    get search() { return state.search; },
    get hash() { return state.hash; },
    get href() { return 'http://localhost' + state.pathname + state.search + state.hash; },
    get origin() { return 'http://localhost'; },
    get protocol() { return 'http:'; },
    get host() { return 'localhost'; },
    get hostname() { return 'localhost'; },
    get port() { return ''; },
    assign: function (u) { applyUrl(u); },
    replace: function (u) { applyUrl(u); },
    reload: function () {},
    toString: function () { return this.href; }
  };

  var fakeHistory = {
    get state() { try { return realWin.history.state; } catch (e) { return null; } },
    get length() { return realWin.history.length; },
    scrollRestoration: 'auto',
    pushState: function (s, t, url) { applyUrl(url); },
    replaceState: function (s, t, url) { applyUrl(url); },
    back: function () {}, forward: function () {}, go: function () {},
    scrollTo: function () {}
  };

  var fakeWin = new Proxy(realWin, {
    get: function (target, prop) {
      if (prop === 'location') return fakeLocation;
      if (prop === 'history') return fakeHistory;
      var v = target[prop];
      return typeof v === 'function' ? v.bind(target) : v;
    },
    set: function (target, prop, value) {
      try { target[prop] = value; } catch (e) {}
      return true;
    }
  });

  realWin.__sqFileWindow = fakeWin;
})();
`;

// 像素版本地补丁：补字体缺字 + 练字经验条
const XP_BAR_DEF = `function XPBar({progress:t,tone:a="gilt",value:u}){const p=Math.max(0,Math.min(1,t)),L=\`rgb(var(--c-\${a}))\`,v=String(Math.floor(p*10)+1).padStart(2,"0");return e.jsxs("div",{className:"xp-wrap w-full",children:[e.jsxs("div",{className:"xp-head mb-2 flex items-end justify-between",children:[e.jsxs("span",{className:"xp-level num",children:["LV.",v]}),e.jsx("span",{className:"xp-value num text-[0.7rem]",style:{color:L},children:u||\`\${Math.round(p*100)}%\`})]}),e.jsx("div",{className:"xp-track",children:e.jsx(I.div,{className:"xp-fill",initial:{width:"0%"},animate:{width:\`\${p*100}%\`},transition:{duration:.8,ease:"linear"}})})]})}\n`;

// 真实时钟 -> 昼夜系数：白天亮、黄昏暗、夜晚全暗；主题基调做微调
const TIME_NIGHT_DEF = `function sqNightByTime(){const d=new Date(),h=d.getHours()+d.getMinutes()/60;let t;if(h<5)t=.96;else if(h<7)t=.96-(h-5)*.43;else if(h<16.5)t=.1;else if(h<19)t=.1+(h-16.5)*.34;else t=.95;return Math.max(0,Math.min(1,t))}\n`;

function applyPatches(code) {
  let out = code;
  // 0) 背景跟随真实时钟昼夜变化
  if (!out.includes('function sqNightByTime(')) {
    const inkStart = out.indexOf('const ss=`#version 300 es');
    if (inkStart < 0) throw new Error('shader anchor not found');
    out = out.slice(0, inkStart) + TIME_NIGHT_DEF + out.slice(inkStart);
  }
  const nightOld = 'a.uniform1f(m.night,T==="voxel"?k==="ink"?1:k==="moss"?.45:0:0)';
  const nightNew = 'a.uniform1f(m.night,T==="voxel"?Math.max(0,Math.min(1,(k==="ink"?1:k==="moss"?.45:0)*.3+sqNightByTime()*.7)):0)';
  if (!out.includes(nightNew)) {
    if (!out.includes(nightOld)) throw new Error('night uniform anchor not found');
    out = out.replace(nightOld, nightNew);
  }
  // 让主题切换/定时刷新都重算 night：挂一个每 10 分钟定时器
  if (!out.includes('sqNightTimer')) {
    const obsAnchor = 'const w=()=>{k=document.documentElement.getAttribute("data-theme")||"ink"';
    if (!out.includes(obsAnchor)) throw new Error('theme observer anchor not found');
    out = out.replace(
      obsAnchor,
      'const sqNightTimer=setInterval(()=>{if(T==="voxel")L()},6e5);const w=()=>{k=document.documentElement.getAttribute("data-theme")||"ink"'
    );
  }
  // 性能优化：主菜单全屏覆盖时，跳过 WebGL 每帧绘制（消除后台空转）
  if (!out.includes('sqMenuActive')) {
    const rafAnchor = 'function z(b){if(!P)return;';
    if (!out.includes(rafAnchor)) throw new Error('shader raf loop anchor not found');
    out = out.replace(
      rafAnchor,
      'function z(b){if(!P)return;if(window.__sqMenuActive){c=requestAnimationFrame(z);return;}'
    );
  }
  // 着色器：夜晚加像素星星（仅体素场景，随 night 显现并缓慢闪烁）
  if (!out.includes('sq-star')) {
    const starAnchor = 'vec3 sunCol = mix(vec3(1.0, 0.96, 0.74), vec3(0.92, 0.94, 1.0), night);\n  col = mix(col, sunCol, sun * 0.95);';
    if (!out.includes(starAnchor)) throw new Error('shader star anchor not found');
    const starCode = starAnchor + `
  // sq-star: 夜晚像素星星，按 8px 网格点状分布，缓慢闪烁
  float starBand = smoothstep(0.52, 0.92, uv.y);
  vec2 starGrid = floor(uv * uRes / 16.0);
  float starSeed = hash21(starGrid + 7.3);
  float starOn = step(0.972, starSeed);
  float twinkle = 0.55 + 0.45 * sin(uTime * 0.9 + starSeed * 42.0);
  vec2 starCell = fract(uv * uRes / 16.0);
  float starDot = step(0.35, starCell.x) * step(starCell.x, 0.65) * step(0.35, starCell.y) * step(starCell.y, 0.65);
  float starAmt = starOn * starDot * starBand * smoothstep(0.35, 0.85, night) * twinkle;
  col = mix(col, vec3(1.0, 1.0, 0.92), starAmt * 0.9);`;
    out = out.replace(starAnchor, starCode);
  }
  // 1) 插入经验条组件
  const qeIdx = out.indexOf('function Qe(');
  if (qeIdx < 0) throw new Error('Qe component not found');
  if (!out.includes('function XPBar(')) {
    out = out.slice(0, qeIdx) + XP_BAR_DEF + out.slice(qeIdx);
  }
  // 2) 首页练字卡片：圆环 -> 经验条
  const cardOld = 'e.jsx(Qe,{progress:d,size:92,stroke:2.5,tone:n,children:';
  const cardNew = 's==="练字"?e.jsx(XPBar,{progress:d,tone:n,value:u?u.slice(0,5):"DONE"}):e.jsx(Qe,{progress:d,size:92,stroke:2.5,tone:n,children:';
  if (!out.includes(cardNew)) {
    if (!out.includes(cardOld)) throw new Error('Home card progress not found');
    out = out.replace(cardOld, cardNew);
  }
  // 3) 练字详情页：圆环 -> 经验条（保留原倒计时内容）
  const detailOld = 'e.jsx(Qe,{progress:R,size:280,stroke:3,tone:t,children:';
  const detailNew = 's==="练字"?e.jsxs("div",{className:"w-full max-w-md",children:[e.jsx("div",{className:"mb-8 text-center",children:e.jsx(V,{mode:"wait",children:e.jsxs(I.div,{initial:{opacity:0,y:12,filter:"blur(6px)"},animate:{opacity:1,y:0,filter:"blur(0px)"},exit:{opacity:0,y:-10,filter:"blur(6px)"},transition:{duration:.5,ease:[.16,1,.3,1]},children:[e.jsx("div",{className:"text-[0.58rem] tracking-[0.32em] text-paper-faint",children:f.label}),m==="after"?e.jsx("div",{className:"mt-4 font-serif text-[2rem] leading-tight",style:{color:L},children:"已完成"}):e.jsxs(e.Fragment,{children:[e.jsx("div",{className:"num mt-3 text-[2.7rem] leading-none tracking-tight",style:{color:L},children:oe(O)}),e.jsx("div",{className:"mt-4 text-[0.66rem] tracking-[0.2em] text-paper-faint",children:m==="before"?"UNTIL START":"REMAINING"})]})]})})}),e.jsx(XPBar,{progress:R,tone:t,value:m==="after"?"100%":"LV "+String(Math.floor(R*10)+1).padStart(2,"0")})]}):e.jsx(Qe,{progress:R,size:280,stroke:3,tone:t,children:';
  if (!out.includes(detailNew)) {
    if (!out.includes(detailOld)) throw new Error('Detail page progress not found');
    out = out.replace(detailOld, detailNew);
  }

  // 4) 练字页：「我不想练字」按钮 + MC You Died 界面
  //    只在 Tt 函数段内插桩，避免影响其他页面
  const ttStart = out.indexOf('function Tt(');
  if (ttStart < 0) throw new Error('Tt component not found');
  const ttEndMatch = /\}function\s+\w+\(/.exec(out.slice(ttStart + 10));
  if (!ttEndMatch) throw new Error('Tt end not found');
  const ttEnd = ttStart + 10 + ttEndMatch.index + 1;
  let tt = out.slice(ttStart, ttEnd);

  if (!tt.includes('mc-death')) {
    // 4a) 注入 dead 状态 + 成就状态 + 打卡/奖励状态 + 触发函数
    const stateAnchor = 'T=r.useRef({}),L=`rgb(var(--c-${t}))`';
    if (!tt.includes(stateAnchor)) throw new Error('Tt state anchor not found');
    const achState =
      'T=r.useRef({}),' +
      '[dead,setDead]=r.useState(!1),' +
      '[ach,setAch]=r.useState(null),' +
      'achTimer=r.useRef(null),' +
      'unlockAch=(title,desc,tone)=>{setAch({title:title,desc:desc,tone:tone}),clearTimeout(achTimer.current),achTimer.current=setTimeout(()=>setAch(null),4600)},' +
      '[checkin,setCheckin]=r.useState(null),' +
      '[reward,setReward]=r.useState(null),' +
      'checkinDays=0,' +
      'readCheckin=()=>{try{const v=localStorage.getItem("sq-calligraphy-checkin"),d=v?JSON.parse(v):{days:[],coins:0,last:null};return d}catch(_){return{days:[],coins:0,last:null}}},' +
      'dateKey=()=>{const n=new Date();return n.getFullYear()+"-"+String(n.getMonth()+1).padStart(2,"0")+"-"+String(n.getDate()).padStart(2,"0")},' +
      'calcStreak=(days,today)=>{let s=0;const set=new Set(days);let c=new Date(today);while(set.has(c.getFullYear()+"-"+String(c.getMonth()+1).padStart(2,"0")+"-"+String(c.getDate()).padStart(2,"0"))){s++;c.setDate(c.getDate()-1)}return s},' +
      'doCheckin=()=>{const d=readCheckin(),today=dateKey();if(d.last===today){setCheckin({days:calcStreak(d.days,today),coins:d.coins,again:!0});return}const days=[...d.days,today],coins=d.coins+1,streak=calcStreak(days,today);localStorage.setItem("sq-calligraphy-checkin",JSON.stringify({days:days,coins:coins,last:today}));setCheckin({days:streak,coins:coins,again:!1});setReward({days:streak,coins:coins})},' +
      'L=`rgb(var(--c-${t}))`';
    tt = tt.replace(stateAnchor, achState);

    // 4a-2) 练完字（时段结束）自动解锁「妙笔生花」成就 + 打卡，仅练字页
    const afterAnchor = 'w.phase==="after"&&!T.current.end&&(T.current.end=!0,x({title:`${s}结束`,body:"辛苦了，别忘了休息"}))';
    if (!tt.includes(afterAnchor)) throw new Error('Tt after-phase anchor not found');
    tt = tt.replace(
      afterAnchor,
      'w.phase==="after"&&!T.current.end&&(T.current.end=!0,x({title:`${s}结束`,body:"辛苦了，别忘了休息"}),s==="练字"&&unlockAch("妙笔生花","一段时光，一笔一画。今日练字已圆满完成。","jade"),s==="练字"&&doCheckin())'
    );

    // 4b) 注入按钮 + 死亡界面（插到第二个 D 区块之前，作为根 children 的兄弟节点）
    const insertAnchor = ',e.jsxs(D,{children:[e.jsx(v,{dir:"none",children:e.jsx(ae,{note:';
    const at = tt.indexOf(insertAnchor);
    if (at < 0) throw new Error('Tt insert anchor not found');
    const deathNode =
      ',s==="练字"?e.jsxs(e.Fragment,{children:[' +
        'e.jsx("div",{className:"mc-giveup-wrap",children:e.jsx("button",{type:"button",className:"btn btn-ghost mc-giveup",onClick:()=>{x({title:"算你狠",body:"放弃练字 +1。但别慌，还能重来。",tone:"cinnabar"}),unlockAch("人生掉链子","关键时刻掉了链子 —— 也是一种难忘的经历。","cinnabar"),setDead(!0)},children:"我不想练字 →"})}),' +
        'dead?e.jsxs("div",{className:"mc-death",children:[' +
          'e.jsx("div",{className:"mc-death-vignette",onClick:()=>x({title:"点这里没用",body:"死亡了就是死亡了，去找 Title Screen 吧。",tone:"cinnabar"})}),' +
          'e.jsxs("div",{className:"mc-death-panel",children:[' +
            'e.jsx("div",{className:"mc-death-title",onClick:()=>x({title:"You Died!",body:"经典永流传。你已经失去了练字的机会。",tone:"cinnabar"}),children:"You Died!"}),' +
            'e.jsx("div",{className:"mc-death-score",onClick:()=>x({title:"Score: 0",body:"零分，但是勇气可嘉。",tone:"cinnabar"}),children:"Score: 0"}),' +
            'e.jsxs("div",{className:"mc-death-btns",children:[' +
              'e.jsx("button",{type:"button",className:"mc-death-btn",onClick:()=>{x({title:"重回练字",body:"欢迎回来，一笔一画，静心养气。",tone:"jade"}),setDead(!1)},children:"Title Screen"}),' +
              'e.jsx("button",{type:"button",className:"mc-death-btn mc-death-btn-alt",onClick:()=>x({title:"还在死了",body:"没有重生选项，只能点 Title Screen。",tone:"cinnabar"}),children:"Respawn"})' +
            ']})' +
          ']})' +
        ']}):null,' +
        'ach?e.jsx("div",{className:"mc-ach",onClick:()=>setAch(null),children:e.jsxs("div",{className:"mc-ach-inner",children:[' +
          'e.jsx("div",{className:"mc-ach-icon",children:"★"}),' +
          'e.jsxs("div",{className:"mc-ach-body",children:[' +
            'e.jsx("div",{className:"mc-ach-eyebrow",children:"成就解锁 · ACHIEVEMENT"}),' +
            'e.jsx("div",{className:"mc-ach-title",children:ach.title}),' +
            'e.jsx("div",{className:"mc-ach-desc",children:ach.desc})' +
          ']})' +
        ']})}):null,' +
        's==="练字"?e.jsxs(e.Fragment,{children:[' +
          'e.jsx("div",{className:"mc-checkin-wrap",children:e.jsx("button",{type:"button",className:"btn btn-ghost mc-checkin-btn",onClick:()=>{const d=readCheckin();x({title:"打卡记录",body:"已连续 "+calcStreak(d.days,dateKey())+" 天 · 金币 x"+d.coins,tone:"gilt"}),doCheckin()},children:"练字打卡 ✓"})}),' +
          'checkin?e.jsx("div",{className:"mc-checkin-toast",onClick:()=>setCheckin(null),children:e.jsxs("div",{className:"mc-checkin-inner",children:[' +
            'e.jsx("div",{className:"mc-checkin-icon",children:"📜"}),' +
            'e.jsxs("div",{className:"mc-checkin-body",children:[' +
              'e.jsx("div",{className:"mc-checkin-eyebrow",children:checkin.again?"今日已打卡":"打卡成功 · CHECK-IN"}),' +
              'e.jsx("div",{className:"mc-checkin-title",children:"连续 "+checkin.days+" 天"}),' +
              'e.jsx("div",{className:"mc-checkin-desc",children:"金币 x"+checkin.coins+(checkin.again?" · 明天再来吧":" · 收获 +1")})' +
            ']})' +
          ']})}):null,' +
          'reward?e.jsxs("div",{className:"mc-reward",children:[' +
            'e.jsx("div",{className:"mc-reward-vignette",onClick:()=>setReward(null)}),' +
            'e.jsxs("div",{className:"mc-reward-panel",children:[' +
              'e.jsx("div",{className:"mc-reward-chest",children:"🎁"}),' +
              'e.jsx("div",{className:"mc-reward-eyebrow",children:"练字奖励 · REWARD"}),' +
              'e.jsx("div",{className:"mc-reward-title",children:"连续 "+reward.days+" 天达成！"}),' +
              'e.jsx("div",{className:"mc-reward-desc",children:"获得 "+reward.days+" 枚金币，累计 "+reward.coins+" 枚"}),' +
              'e.jsxs("div",{className:"mc-reward-coins",children:Array.from({length:Math.min(reward.days,7)}).map((_,i)=>e.jsx("span",{className:"mc-coin",children:"🪙"},i))}),' +
              'e.jsx("button",{type:"button",className:"mc-death-btn",onClick:()=>setReward(null),children:"收下奖励"})' +
            ']})' +
          ']}):null' +
        ']}):null' +
      ']}):null';
    tt = tt.slice(0, at) + deathNode + tt.slice(at);

    out = out.slice(0, ttStart) + tt + out.slice(ttEnd);
  }

  // ============================================================
  // ============================================================
  // 6) 查找学习资料功能：功能列表项 + 路由 + 组件 + 多语言 nav
  // ============================================================
  if (!out.includes('function lb(')) {
    // 6a) 功能列表项：/reaction 之后插入 /library
    const peAnchor = 'Icon:Ht}]';
    if (!out.includes(peAnchor)) throw new Error('Pe array end anchor not found');
    out = out.replace(
      peAnchor,
      'Icon:Ht},{path:"/library",label:"查找学习资料",en:"LIBRARY",index:"12",desc:"学科知识 · 要点速查 · 本地资料库",accent:"gilt",Icon:Ut}]'
    );

    // 6b) 路由：/reaction 之后插入 /library
    const routeAnchor = 'e.jsx(ta,{})}),e.jsx(q,{path:"*",element:e.jsx(sa,{})})]})}';
    if (!out.includes(routeAnchor)) throw new Error('route anchor not found');
    out = out.replace(
      routeAnchor,
      'e.jsx(ta,{})}),e.jsx(q,{path:"/library",element:e.jsx(lb,{})}),e.jsx(q,{path:"*",element:e.jsx(sa,{})})]})}'
    );

    // 6c) 组件定义：在 sa 组件前注入 lb（查找学习资料）
    const saStart = out.indexOf('function sa(');
    if (saStart < 0) throw new Error('sa component not found');
    out = out.slice(0, saStart) + LIBRARY_DEF + LIBRARY_DATA + out.slice(saStart);
  }

  // 5) MC 基岩版主菜单 + 存档选择 + 设置 + 多语言
  // ============================================================
  if (!out.includes('function McMenu(')) {
    // 5a) 注入 McMenu 组件定义（在 aa 组件前）
    const aaStart = out.indexOf('function aa(){');
    if (aaStart < 0) throw new Error('aa component not found');
    out = out.slice(0, aaStart) + MC_MENU_DEF + out.slice(aaStart);

    // 5b) 在 aa 的 Fragment 里挂载 <McMenu/>（在 e.jsx(ts,{}) 前）
    const mountAnchor = 'e.jsx(ts,{})]})}';
    if (!out.includes(mountAnchor)) throw new Error('aa mount anchor not found');
    out = out.replace(mountAnchor, 'e.jsx(McMenu,{}),e.jsx(ts,{})]})}');
  }
  return out;
}

// 查找学习资料：内置资料库数据（本地离线，无需联网）
const LIBRARY_DATA = `const sqLibrary=[{cat:"语文",title:"古诗鉴赏四步法",tags:["古诗","方法"],body:"一、读标题，明题材；二、抓意象，品意境；三、析手法，懂技巧；四、联背景，悟情感。意象如「月」多思乡、「柳」多惜别、「梅」多高洁。"},{cat:"语文",title:"常见修辞手法速记",tags:["修辞","基础"],body:"比喻：明喻暗喻借喻；拟人：把物当人写；夸张：夸大或缩小；排比：结构相似的三个及以上句子；对偶：字数相等结构相同；设问：自问自答；反问：答案在问中。"},{cat:"数学",title:"一元二次方程求根公式",tags:["方程","公式"],body:"ax²+bx+c=0（a≠0），判别式 Δ=b²−4ac。Δ>0 两实根；Δ=0 一实根；Δ<0 无实根。求根：x=(−b±√Δ)/(2a)。根与系数：x₁+x₂=−b/a，x₁x₂=c/a。"},{cat:"数学",title:"三角函数基础恒等式",tags:["三角","公式"],body:"sin²α+cos²α=1；tanα=sinα/cosα；sin2α=2sinαcosα；cos2α=cos²α−sin²α；和角：sin(α±β)=sinαcosβ±cosαsinβ。"},{cat:"英语",title:"不规则动词速查（高频）",tags:["动词","词汇"],body:"go-went-gone；do-did-done；take-took-taken；make-made-made；see-saw-seen；come-came-come；run-ran-run；write-wrote-written；begin-began-begun；bring-brought-brought。"},{cat:"英语",title:"八大时态一句话辨析",tags:["时态","语法"],body:"一般现在表习惯；一般过去表已完；一般将来表打算；现在进行正发生；过去进行当时正；现在完成已持续；过去完成先于前；将来进行将来时正进行。"},{cat:"物理",title:"牛顿三大定律",tags:["力学","定律"],body:"第一定律（惯性）：物体不受外力时保持匀速直线或静止。第二定律：F=ma，力是改变运动状态的原因。第三定律：作用力与反作用力大小相等、方向相反、作用在不同物体上。"},{cat:"物理",title:"电学核心公式",tags:["电学","公式"],body:"欧姆定律 I=U/R；电功率 P=UI=I²R=U²/R；电功 W=UIt；串联电流相等、电压相加；并联电压相等、电流相加。串联总电阻 R=R₁+R₂，并联 1/R=1/R₁+1/R₂。"},{cat:"化学",title:"常见元素化合价口诀",tags:["化合价","口诀"],body:"一价氢氯钾钠银，二价氧钙钡镁锌，三铝四硅五价磷，二三铁、二四碳，二四六硫都齐全，铜汞二价最常见。单质化合价为零。"},{cat:"化学",title:"金属活动性顺序表",tags:["金属","顺序"],body:"K Ca Na Mg Al Zn Fe Sn Pb (H) Cu Hg Ag Pt Au（钾钙钠镁铝锌铁锡铅氢铜汞银铂金）。排在氢前的金属能置换酸中的氢；排在前面的金属能把后面的金属从其盐溶液中置换出来。"},{cat:"生物",title:"细胞结构与功能",tags:["细胞","结构"],body:"细胞膜：控制物质进出；细胞质：代谢场所；细胞核：遗传信息库；线粒体：呼吸作用供能；叶绿体：光合作用（植物）；液泡：储存物质；细胞壁：支撑保护（植物）。"},{cat:"生物",title:"光合作用与呼吸作用",tags:["代谢","过程"],body:"光合作用：CO₂+H₂O→光能/叶绿体→有机物+O₂，合成有机物、储存能量。呼吸作用：有机物+O₂→CO₂+H₂O+能量，分解有机物、释放能量。两者相互依存、对立统一。"},{cat:"历史",title:"中国古代朝代顺序",tags:["朝代","时间线"],body:"夏商西周，春秋战国；秦汉三国，两晋南北朝；隋唐五代，宋元明清。口诀：夏商与西周，东周分两段，春秋和战国，一统秦两汉，三分魏蜀吴，两晋前后延，南北朝并立，隋唐五代传，宋元明清后，皇朝至此完。"},{cat:"历史",title:"四大发明与意义",tags:["发明","文化"],body:"造纸术：东汉蔡伦改进，推动文化传播；印刷术：毕昇活字印刷，加速知识扩散；指南针：北宋用于航海，开辟新航路；火药：唐末用于军事，改变战争形态。"},{cat:"地理",title:"中国地形三大阶梯",tags:["地形","中国"],body:"第一阶梯：青藏高原，平均海拔4000米以上；第二阶梯：内蒙古高原、黄土高原、云贵高原等，海拔1000-2000米；第三阶梯：东部平原丘陵，海拔500米以下。西高东低，呈阶梯状分布。"},{cat:"地理",title:"气候类型与特征速记",tags:["气候","特征"],body:"热带雨林：全年高温多雨；热带季风：全年高温，分旱雨季；地中海：夏干热冬湿暖；温带海洋：全年温和湿润；温带季风：夏热多雨冬冷干；亚热带季风：夏热冬温、雨热同期。"},{cat:"政治",title:"矛盾的普遍性与特殊性",tags:["哲学","辩证"],body:"普遍性：矛盾存在于一切事物中并贯穿始终；特殊性：不同事物的矛盾各有特点。普遍性寓于特殊性之中，特殊性离不开普遍性。要坚持具体问题具体分析。"},{cat:"政治",title:"经济生活核心概念",tags:["经济","概念"],body:"价值规律：商品价值量由社会必要劳动时间决定，价格围绕价值上下波动。供求影响价格，价格影响供求。货币具有价值尺度、流通手段等职能。市场调节有自发性、盲目性、滞后性。"}];`;
// 查找学习资料组件定义（可用 e/r/D/v/V/I/He/Ut/X/Bt 等）
const LIBRARY_DEF = `function lb(){const[t,s]=r.useState(""),[l,a]=r.useState("全部"),[o,n]=r.useState(null),[i,d]=Bt("sq-library-fav",[]);const u=r.useMemo(()=>sqLibrary.map(x=>x.cat).filter((x,j,m)=>m.indexOf(x)===j),[]),c=sqLibrary.filter(x=>(l==="全部"||x.cat===l)&&(t===""||x.title.includes(t)||x.tags.some(g=>g.includes(t))||x.body.includes(t))),f=k=>d(x=>x.includes(k)?x.filter(y=>y!==k):[...x,k]),m=k=>i.includes(k),p=(k,x)=>{n&&navigator.clipboard&&navigator.clipboard.writeText(x).catch(()=>{});x&&n(x)};return e.jsxs("div",{className:"relative",children:[e.jsxs(D,{className:"pt-[152px] md:pt-[188px]",children:[e.jsx(v,{dir:"none",children:e.jsxs("div",{className:"flex items-center gap-4",children:[e.jsx("span",{className:"index-mark",children:"12"}),e.jsx("span",{className:"h-px w-10 bg-line-strong"}),e.jsx("span",{className:"text-[0.6rem] tracking-[0.34em] text-paper-faint",children:"LIBRARY"})]})}),e.jsx(v,{delay:.08,children:e.jsx("h1",{className:"mt-5 font-serif text-display-md text-paper",children:"查找学习资料"})}),e.jsx(v,{delay:.14,children:e.jsx("p",{className:"mt-4 max-w-xl text-[0.95rem] leading-[1.95] text-paper-dim",children:"学科要点速查，内置本地资料库。输入关键词或按学科筛选，点击卡片可复制内容。"})})]}),e.jsx(D,{children:e.jsxs("div",{className:"flex flex-col gap-5",children:[e.jsx("div",{className:"relative",children:e.jsxs(e.Fragment,{children:[e.jsx("span",{className:"pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-paper-faint",children:e.jsx(Ut,{size:18})}),e.jsx("input",{className:"field !pl-11",placeholder:"搜索知识点、公式、口诀…",value:t,onChange:g=>s(g.target.value)})]})}),e.jsxs("div",{className:"flex flex-wrap gap-2",children:["全部",...u].map((x,j)=>e.jsx("button",{type:"button",onClick:()=>a(x),className:"btn "+(l===x?"btn-gilt":"btn-ghost")+" !min-h-[34px] !px-3.5 !text-[0.74rem]",children:x},j))}),e.jsxs("div",{className:"mt-1 flex items-center gap-4 text-[0.66rem] tracking-[0.2em] text-paper-faint",children:[e.jsx("span",{children:"共 "+c.length+" 条"}),(t||l!=="全部")?e.jsx("button",{type:"button",className:"text-paper-dim underline underline-offset-4 hover:text-paper",onClick:()=>{s("");a("全部")},children:"清除筛选"}):null]}),e.jsxs("div",{className:"grid gap-4 md:grid-cols-2",children:c.map((x,j)=>e.jsx(v,{delay:.04*j,children:e.jsxs("div",{className:"panel p-6 flex flex-col gap-3",children:[e.jsxs("div",{className:"flex items-start justify-between gap-3",children:[e.jsxs("div",{className:"flex flex-col gap-1.5 min-w-0",children:[e.jsx("span",{className:"text-[0.56rem] tracking-[0.24em] text-paper-faint",children:x.cat+" · "+x.tags.join(" / ")}),e.jsx("h3",{className:"font-serif text-[1.05rem] leading-snug text-paper",children:x.title})]}),e.jsx("button",{type:"button","aria-label":"收藏",onClick:()=>f(x.title),className:"flex-none text-[1.05rem] leading-none transition-transform hover:scale-110",style:{color:m(x.title)?"rgb(var(--c-gilt))":"rgb(var(--c-line-strong))"},children:m(x.title)?"★":"☆"})]}),e.jsx("p",{className:"text-[0.82rem] leading-[1.85] text-paper-dim",children:x.body}),e.jsx("div",{className:"mt-auto flex items-center justify-between gap-3",children:[e.jsx("button",{type:"button",className:"btn btn-ghost !min-h-[34px] !px-4 !text-[0.72rem]",onClick:()=>p(null,x.title+"\\n"+x.body),children:"复制内容"}),o===x.title?e.jsx("span",{className:"text-[0.7rem] text-jade",children:"已复制 ✓"}):null]})]})},j))}),c.length===0?e.jsx("div",{className:"panel p-10 text-center text-[0.85rem] text-paper-faint",children:"没有匹配的资料，换个关键词试试吧。"}):null,(i&&i.length)?e.jsx("div",{className:"panel-flat p-6",children:e.jsxs(e.Fragment,{children:[e.jsx("div",{className:"mb-3 text-[0.6rem] tracking-[0.24em] text-paper-faint",children:"我的收藏 · "+i.length+" 条"}),e.jsxs("div",{className:"flex flex-wrap gap-2",children:i.map((x,j)=>e.jsx("span",{className:"rounded-md border border-line px-3 py-1 text-[0.78rem] text-paper-dim",children:x},j))})]})}):null]})})]})}`;

// MC 基岩版主菜单组件定义（注入到 entry chunk 作用域，可用 e/r/vt/de/Me/Pe/Ce/ue）
const MC_MENU_DEF = `function McMenu(){const t=vt(),s=Me(),a=s.style,l=s.setStyle;const[k,setK]=r.useState(()=>{try{return localStorage.getItem("sq-lang")||"zh"}catch(_){return"zh"}}),d=Pe.find(o=>o.path===t.pathname),[m,setM]=r.useState(!1),[g,setG]=r.useState(!1),[h,setH]=r.useState(null),L=i18n[k],A=L.menuTitle,btns=Pe.filter(o=>o.path!=="/"),saveSlots=[{id:1,name:L.world+" · "+L.survival,time:L.newWorld,desc:L.newWorldDesc,img:"dirt"},{id:2,name:L.world+" · "+L.creative,time:L.empty,desc:L.emptyDesc,img:"grass"},{id:3,name:L.world+" · "+L.hardcore,time:L.empty,desc:L.emptyDesc,img:"stone"}];r.useEffect(()=>{const act=a==="voxel"&&d&&d.path==="/";try{window.__sqMenuActive=act}catch(_){};return()=>{try{window.__sqMenuActive=!1}catch(_){}}},[a,d]);r.useEffect(()=>{try{localStorage.setItem("sq-lang",k)}catch(_){}},k);const setLang=o=>{setK(o),setG(!1)};return a==="voxel"&&d&&d.path==="/"?e.jsxs(e.Fragment,{children:[e.jsx("div",{className:"mc-menu",children:e.jsxs("div",{className:"mc-menu-inner",children:[e.jsx("div",{className:"mc-menu-logo",children:e.jsxs(e.Fragment,{children:[e.jsx("span",{className:"mc-menu-logo-zh",children:Array.from(A).map((ch,idx)=>e.jsx("span",{className:"mc-menu-char","aria-label":ch,children:ch},idx))}),e.jsx("span",{className:"mc-menu-logo-en",children:"SEQUOIA"})]})}),e.jsxs("div",{className:"mc-menu-btns",children:btns.map((o,n)=>e.jsx("button",{type:"button",className:"mc-menu-btn",onClick:()=>setH(o),children:e.jsxs("span",{className:"mc-menu-btn-inner",children:[e.jsx("span",{className:"mc-menu-btn-label",children:L.nav[o.path]||o.label}),e.jsx("span",{className:"mc-menu-btn-en",children:o.en})]})},o.path))}),e.jsxs("div",{className:"mc-menu-bottom",children:[e.jsx("span",{className:"mc-menu-ver",children:"SEQUOIA "+L.version+" · "+L.edition}),e.jsxs("div",{className:"mc-menu-actions",children:[e.jsx("button",{type:"button",className:"mc-menu-ico",onClick:()=>setG(!0),"aria-label":L.settings,children:"⚙"}),e.jsx("button",{type:"button",className:"mc-menu-ico",onClick:()=>{const o=["zh","en","ja","ko"].filter(x=>x!==k);setLang(o[0])},"aria-label":L.language,children:k==="zh"?"中":k==="en"?"EN":k==="ja"?"日":"韩"})]})]})]})}),h?e.jsxs("div",{className:"mc-save",children:[e.jsx("div",{className:"mc-save-vignette",onClick:()=>setH(null)}),e.jsxs("div",{className:"mc-save-panel",children:[e.jsx("div",{className:"mc-save-title",children:L.selectWorld}),e.jsx("div",{className:"mc-save-sub",children:h.label+" · "+h.en}),e.jsxs("div",{className:"mc-save-list",children:saveSlots.map(slot=>e.jsxs("div",{className:"mc-save-slot",children:[e.jsx("div",{className:"mc-save-img mc-save-img-"+slot.img}),e.jsxs("div",{className:"mc-save-info",children:[e.jsx("div",{className:"mc-save-name",children:slot.name}),e.jsx("div",{className:"mc-save-meta",children:slot.time})]}),e.jsx("div",{className:"mc-save-desc",children:slot.desc}),e.jsx("button",{type:"button",className:"mc-menu-btn mc-save-enter",onClick:()=>{setH(null),setM(!1)},children:e.jsxs("span",{className:"mc-menu-btn-inner",children:[e.jsx(de,{to:h.path,className:"mc-save-link",children:L.play})]})})]},slot.id))}),e.jsx("button",{type:"button",className:"mc-save-close",onClick:()=>setH(null),children:L.back})]})]}):null,g?e.jsxs("div",{className:"mc-settings",children:[e.jsx("div",{className:"mc-save-vignette",onClick:()=>setG(!1)}),e.jsxs("div",{className:"mc-save-panel mc-settings-panel",children:[e.jsx("div",{className:"mc-save-title",children:L.settings}),e.jsx("div",{className:"mc-settings-group",children:L.language}),e.jsxs("div",{className:"mc-settings-opts",children:["zh","en","ja","ko"].map(o=>e.jsx("button",{type:"button",className:"mc-settings-opt"+(k===o?" mc-settings-opt-on":""),onClick:()=>setLang(o),children:L.langNames[o]},o))}),e.jsx("div",{className:"mc-settings-group",children:L.mode}),e.jsxs("div",{className:"mc-settings-opts",children:Object.keys(Ce).map(o=>e.jsx("button",{type:"button",className:"mc-settings-opt"+(a===o?" mc-settings-opt-on":""),onClick:()=>l(o),children:L.modeNames[o]||Ce[o].label},o))}),e.jsx("div",{className:"mc-settings-group",children:L.theme}),e.jsxs("div",{className:"mc-settings-opts",children:Object.keys(ue).map(o=>e.jsx("button",{type:"button",className:"mc-settings-opt"+(s.theme===o?" mc-settings-opt-on":""),onClick:()=>s.setTheme(o),children:L.themeNames[o]||ue[o].label},o))}),e.jsx("button",{type:"button",className:"mc-save-close",onClick:()=>setG(!1),children:L.done})]})]}):null]}):null}

// 多语言文案字典（外壳层：主菜单/存档/设置）
const i18n={
zh:{menuTitle:"生存手册",version:"1.0",edition:"基岩版",settings:"设置",language:"语言",selectWorld:"选择世界",play:"进入",back:"返回",done:"完成",newWorld:"新世界",empty:"（空）",newWorldDesc:"开始新的冒险",emptyDesc:"尚未创建",survival:"生存",creative:"创造",hardcore:"硬核",world:"世界",nav:{"/practice":"练字提醒器","/discussion":"小组讨论","/quotes":"名言生成器","/gaokao":"高考倒计时","/picker":"随机点名","/essay":"作文赏析","/poster":"大字报","/games":"小游戏","/words":"好词积累","/reaction":"反应测试","/library":"学习资料"},langNames:{zh:"中文",en:"English",ja:"日本語",ko:"한국어"},mode:"风格模式",modeNames:{ink:"创造",voxel:"生存"},theme:"主题配色",themeNames:{ink:"夜观",paper:"宣纸",moss:"苔痕"}},
en:{menuTitle:"SURVIVAL MANUAL",version:"1.0",edition:"Bedrock",settings:"Settings",language:"Language",selectWorld:"Select World",play:"Play",back:"Back",done:"Done",newWorld:"New World",empty:"(Empty)",newWorldDesc:"Start a new adventure",emptyDesc:"Not created yet",survival:"Survival",creative:"Creative",hardcore:"Hardcore",world:"World",nav:{"/practice":"Handwriting","/discussion":"Discussion","/quotes":"Quotes","/gaokao":"Countdown","/picker":"Picker","/essay":"Essay","/poster":"Poster","/games":"Games","/words":"Words","/reaction":"Reaction","/library":"Library"},langNames:{zh:"中文",en:"English",ja:"日本語",ko:"한국어"},mode:"Style",modeNames:{ink:"Creative",voxel:"Survival"},theme:"Theme",themeNames:{ink:"Night",paper:"Paper",moss:"Moss"}},
ja:{menuTitle:"サバイバル手帳",version:"1.0",edition:"統合版",settings:"設定",language:"言語",selectWorld:"ワールド選択",play:"プレイ",back:"戻る",done:"完了",newWorld:"新しいワールド",empty:"（空）",newWorldDesc:"新しい冒険を始める",emptyDesc:"未作成",survival:"サバイバル",creative:"クリエイティブ",hardcore:"ハードコア",world:"ワールド",nav:{"/practice":"書写","/discussion":"討論","/quotes":"名言","/gaokao":"カウントダウン","/picker":"抽選","/essay":"作文","/poster":"ポスター","/games":"ゲーム","/words":"語彙","/reaction":"反応","/library":"資料"},langNames:{zh:"中文",en:"English",ja:"日本語",ko:"한국어"},mode:"モード",modeNames:{ink:"クリエイティブ",voxel:"サバイバル"},theme:"テーマ",themeNames:{ink:"夜",paper:"紙",moss:"苔"}},
ko:{menuTitle:"생존 수첩",version:"1.0",edition:"베드락",settings:"설정",language:"언어",selectWorld:"세계 선택",play:"플레이",back:"뒤로",done:"완료",newWorld:"새 세계",empty:"(비어 있음)",newWorldDesc:"새 모험 시작",emptyDesc:"아직 없음",survival:"서바이벌",creative:"크리에이티브",hardcore:"하드코어",world:"세계",nav:{"/practice":"필사","/discussion":"토론","/quotes":"명언","/gaokao":"카운트다운","/picker":"추첨","/essay":"작문","/poster":"포스터","/games":"게임","/words":"어휘","/reaction":"반응","/library":"자료"},langNames:{zh:"中文",en:"English",ja:"日本語",ko:"한국어"},mode:"모드",modeNames:{ink:"크리에이티브",voxel:"서바이벌"},theme:"테마",themeNames:{ink:"밤",paper:"종이",moss:"이끼"}}
};
`;

// 「册」像素字形（16x16 网格，MC 像素字体风格）：
// 左右两条竖 + 中间一横（偏下），接近真实「册」字
const pixelCe = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16' shape-rendering='crispEdges'><path fill='black' d='M4 1h3v14H4zM10 1h3v14h-3zM4 9h9v3H4z'/></svg>`;
const pixelCeUrl = `data:image/svg+xml,${encodeURIComponent(pixelCe)}`;
const patchCss = `
/* Minecraft 原版经验条 */
.xp-wrap{width:100%;max-width:none}
.xp-head{font-size:.75rem;line-height:1}
.xp-level{
  color:#55ffff;
  font-size:1.15rem;
  letter-spacing:.08em;
  text-shadow:2px 2px 0 #000,-2px -2px 0 #000,2px -2px 0 #000,-2px 2px 0 #000,0 2px 0 #000,2px 0 0 #000,0 -2px 0 #000,-2px 0 0 #000;
}
.xp-value{letter-spacing:.08em}
.xp-track{
  position:relative;
  height:14px;
  background:#3f3f3f;
  border:2px solid #000;
  box-shadow:inset 0 0 0 1px #000;
  overflow:hidden;
}
.xp-fill{
  height:100%;
  background:#80fd80;
  box-shadow:inset 0 -1px 0 rgba(0,0,0,.12);
}

/* MC 死亡界面 */
.mc-giveup-wrap{margin-top:1.5rem;display:flex;justify-content:center}
.mc-giveup{
  color:#ff6b6b!important;
  border-color:rgba(255,107,107,.45)!important;
  transition:transform .12s steps(2),background-color .15s,box-shadow .15s;
}
.mc-giveup:hover{transform:translateY(-2px);box-shadow:0 4px 0 rgba(255,107,107,.28)}
.mc-giveup:active{transform:translateY(1px) scale(.97)}
.mc-death{
  position:fixed;
  top:0;
  left:0;
  width:100vw;
  height:100vh;
  z-index:85;
  display:flex;
  align-items:center;
  justify-content:center;
  pointer-events:auto;
  animation:mc-death-in .28s steps(4) both;
}
@keyframes mc-death-in{from{opacity:0}to{opacity:1}}
.mc-death-vignette{
  position:absolute;
  inset:0;
  cursor:not-allowed;
  background:radial-gradient(ellipse at center,rgba(0,0,0,.25) 0%,rgba(90,0,0,.55) 55%,rgba(60,0,0,.85) 100%);
}
.mc-death-panel{
  position:relative;
  display:flex;
  flex-direction:column;
  align-items:center;
  gap:1.4rem;
  padding:2rem 3rem;
  text-align:center;
  animation:mc-death-panel-in .45s cubic-bezier(.2,.9,.25,1) both;
}
@keyframes mc-death-panel-in{from{opacity:0;transform:scale(1.12) translateY(12px)}to{opacity:1;transform:scale(1) translateY(0)}}
.mc-death-title{
  color:#fff;
  font-size:clamp(2.5rem,7vw,5rem);
  font-weight:700;
  line-height:1;
  letter-spacing:.04em;
  cursor:help;
  transition:transform .1s steps(2),filter .15s;
  text-shadow:4px 4px 0 #3b0000,-2px -2px 0 #3b0000,2px -2px 0 #3b0000,-2px 2px 0 #3b0000,2px 2px 0 #3b0000,0 4px 12px rgba(0,0,0,.8);
}
.mc-death-title:hover{filter:brightness(1.15)}
.mc-death-title:active{transform:scale(.97)}
.mc-death-score{
  color:#e0e0e0;
  font-size:.9rem;
  letter-spacing:.14em;
  cursor:help;
  transition:color .15s;
  text-shadow:2px 2px 0 #000;
}
.mc-death-score:hover{color:#fff}
.mc-death-btns{display:flex;gap:1rem;margin-top:.5rem;flex-wrap:wrap;justify-content:center}
.mc-death-btn{
  appearance:none;
  cursor:pointer;
  padding:.8rem 1.6rem;
  border:2px solid;
  border-color:#c6c6c6 #373737 #373737 #c6c6c6;
  background:#8b8b8b;
  color:#fff;
  font:inherit;
  font-size:.85rem;
  letter-spacing:.12em;
  text-shadow:1px 1px 0 #373737;
  box-shadow:inset 0 0 0 1px #000;
  transition:transform .08s steps(2),background-color .12s;
}
.mc-death-btn:hover{background:#9c9c9c}
.mc-death-btn:active{border-color:#373737 #c6c6c6 #c6c6c6 #373737;background:#7a7a7a;transform:translateY(2px)}
.mc-death-btn-alt{color:#c9c9c9;font-size:.78rem}
@media (prefers-reduced-motion:reduce){.mc-death,.mc-death-panel{animation:none}}

/* 成就解锁横幅 */
.mc-ach{
  position:fixed;
  right:1.25rem;
  top:calc(100vh - 130px);
  z-index:95;
  cursor:pointer;
  animation:mc-ach-in .5s cubic-bezier(.16,1,.3,1) both;
}
@keyframes mc-ach-in{from{opacity:0;transform:translateX(120%)}to{opacity:1;transform:translateX(0)}}
.mc-ach-inner{
  display:flex;
  align-items:center;
  gap:1rem;
  min-width:min(340px,calc(100vw - 2.5rem));
  padding:1rem 1.2rem;
  border:3px solid;
  border-color:#f2d77a #6b5a20 #6b5a20 #f2d77a;
  background:linear-gradient(180deg,#2a2a2a 0%,#1c1c1c 100%);
  box-shadow:inset 0 0 0 1px #000,0 6px 20px rgba(0,0,0,.5);
}
.mc-ach-icon{
  flex:none;
  width:44px;
  height:44px;
  display:grid;
  place-items:center;
  font-size:1.5rem;
  color:#ffd94a;
  background:#4a3d12;
  border:2px solid;
  border-color:#ffe98a #7a6620 #7a6620 #ffe98a;
  text-shadow:2px 2px 0 #000;
}
.mc-ach-body{min-width:0;display:flex;flex-direction:column;gap:.2rem}
.mc-ach-eyebrow{color:#c9b46a;font-size:.58rem;letter-spacing:.18em}
.mc-ach-title{color:#fff3c4;font-size:1.05rem;letter-spacing:.06em;text-shadow:2px 2px 0 #000}
.mc-ach-desc{color:#b8b8b8;font-size:.72rem;line-height:1.5}
@media (prefers-reduced-motion:reduce){.mc-ach{animation:none}}
/* 练字打卡按钮 */
.mc-checkin-wrap{margin-top:1rem;display:flex;justify-content:center}
.mc-checkin-btn{
  color:#55ffff!important;
  border-color:rgba(85,255,255,.45)!important;
  transition:transform .12s steps(2),background-color .15s,box-shadow .15s;
}
.mc-checkin-btn:hover{transform:translateY(-2px);box-shadow:0 4px 0 rgba(85,255,255,.25)}
.mc-checkin-btn:active{transform:translateY(1px) scale(.97)}
/* 打卡结果 toast */
.mc-checkin-toast{
  position:fixed;
  left:1.25rem;
  top:calc(100vh - 130px);
  z-index:95;
  cursor:pointer;
  animation:mc-ach-in .5s cubic-bezier(.16,1,.3,1) both;
}
.mc-checkin-inner{
  display:flex;
  align-items:center;
  gap:1rem;
  min-width:min(300px,calc(100vw - 2.5rem));
  padding:1rem 1.2rem;
  border:3px solid;
  border-color:#7ad2f2 #204a6b #204a6b #7ad2f2;
  background:linear-gradient(180deg,#16282f 0%,#0f1c22 100%);
  box-shadow:inset 0 0 0 1px #000,0 6px 20px rgba(0,0,0,.5);
}
.mc-checkin-icon{flex:none;font-size:1.5rem;filter:drop-shadow(2px 2px 0 #000)}
.mc-checkin-body{min-width:0;display:flex;flex-direction:column;gap:.2rem}
.mc-checkin-eyebrow{color:#6fc3e0;font-size:.58rem;letter-spacing:.18em}
.mc-checkin-title{color:#bff3ff;font-size:1.05rem;letter-spacing:.06em;text-shadow:2px 2px 0 #000}
.mc-checkin-desc{color:#8fb6c4;font-size:.72rem;line-height:1.5}
/* 练字奖励弹窗 */
.mc-reward{
  position:fixed;
  top:0;left:0;
  width:100vw;height:100vh;
  z-index:96;
  display:flex;align-items:center;justify-content:center;
  animation:mc-death-in .28s steps(4) both;
}
.mc-reward-vignette{
  position:absolute;inset:0;
  background:radial-gradient(ellipse at center,rgba(0,0,0,.3) 0%,rgba(20,20,0,.6) 60%,rgba(10,10,0,.85) 100%);
}
.mc-reward-panel{
  position:relative;
  display:flex;flex-direction:column;align-items:center;
  gap:.9rem;padding:2rem 2.5rem;
  text-align:center;
  border:3px solid;border-color:#f2d77a #6b5a20 #6b5a20 #f2d77a;
  background:linear-gradient(180deg,#2a2a2a 0%,#1c1c1c 100%);
  box-shadow:inset 0 0 0 1px #000,0 10px 40px rgba(0,0,0,.6);
  animation:mc-death-panel-in .45s cubic-bezier(.2,.9,.25,1) both;
}
.mc-reward-chest{
  font-size:4rem;line-height:1;
  animation:mc-chest-pop .6s cubic-bezier(.2,.9,.3,1.4) both;
  filter:drop-shadow(0 6px 12px rgba(0,0,0,.6));
}
@keyframes mc-chest-pop{from{opacity:0;transform:translateY(14px) scale(.4)}to{opacity:1;transform:translateY(0) scale(1)}}
.mc-reward-eyebrow{color:#c9b46a;font-size:.58rem;letter-spacing:.24em}
.mc-reward-title{color:#fff3c4;font-size:1.4rem;letter-spacing:.06em;text-shadow:3px 3px 0 #000}
.mc-reward-desc{color:#b8b8b8;font-size:.8rem;line-height:1.6}
.mc-reward-coins{display:flex;gap:.3rem;flex-wrap:wrap;justify-content:center;margin:.2rem 0}
.mc-coin{font-size:1.4rem;line-height:1;filter:drop-shadow(1px 1px 0 #000);animation:mc-coin-pop .5s cubic-bezier(.2,.9,.3,1.4) both}
@keyframes mc-coin-pop{from{opacity:0;transform:translateY(14px) scale(.4)}to{opacity:1;transform:translateY(0) scale(1)}}
@media (prefers-reduced-motion:reduce){.mc-reward,.mc-reward-panel,.mc-reward-chest,.mc-coin{animation:none}}
/* 补齐 FusionPixel 缺失的“册”字形 */
[data-style=voxel] [aria-label="册"] > span > span{position:relative;color:transparent!important}
[data-style=voxel] [aria-label="册"] > span > span::after{content:"";position:absolute;inset:0;background:rgb(var(--c-gilt));-webkit-mask:url("${pixelCeUrl}") center/contain no-repeat;mask:url("${pixelCeUrl}") center/contain no-repeat;pointer-events:none}
/* 主菜单逐字标题的“册” */
[data-style=voxel] .mc-menu-char[aria-label="册"]{position:relative;color:transparent!important}
[data-style=voxel] .mc-menu-char[aria-label="册"]::after{content:"";position:absolute;inset:0;background:currentColor;-webkit-mask:url("${pixelCeUrl}") center/contain no-repeat;mask:url("${pixelCeUrl}") center/contain no-repeat;pointer-events:none;color:#fff}

/* ============ MC 基岩版主菜单 ============ */
.mc-menu{
  position:fixed;inset:0;z-index:70;
  display:flex;align-items:center;justify-content:center;
  background:
    radial-gradient(ellipse at 50% 0%, rgba(120,180,255,.08) 0%, transparent 55%),
    linear-gradient(180deg, rgba(6,10,20,.92) 0%, rgba(10,16,32,.88) 40%, rgba(6,10,20,.95) 100%);
  overflow-y:auto;
  animation:mc-menu-in .5s ease both;
}
@keyframes mc-menu-in{from{opacity:0}to{opacity:1}}
.mc-menu-inner{
  display:flex;flex-direction:column;align-items:center;
  gap:1.1rem;
  padding:2.5rem 1.5rem;
  width:100%;max-width:640px;
  text-align:center;
  margin:auto;
}
.mc-menu-logo{display:flex;flex-direction:column;align-items:center;gap:.3rem}
.mc-menu-logo-zh{
  color:#fff;
  font-size:clamp(1.8rem,5.5vw,3rem);
  font-weight:700;line-height:1;letter-spacing:.06em;
  text-shadow:4px 4px 0 #1a1a1a,-2px -2px 0 #1a1a1a,2px -2px 0 #1a1a1a,-2px 2px 0 #1a1a1a,0 6px 18px rgba(0,0,0,.8);
}
.mc-menu-logo-en{
  color:#ffd94a;
  font-size:clamp(.6rem,1.8vw,.85rem);letter-spacing:.45em;
  text-shadow:2px 2px 0 #000;
}
.mc-menu-btns{
  display:flex;flex-direction:column;gap:.5rem;width:100%;
  max-width:420px;margin-top:.3rem;
  max-height:46vh;overflow-y:auto;padding:.2rem .4rem;
}
.mc-menu-btns::-webkit-scrollbar{width:8px}
.mc-menu-btns::-webkit-scrollbar-thumb{background:#4a4a4a;border:2px solid #1a1a1a}
.mc-menu-btns::-webkit-scrollbar-track{background:#1a1a1a}
.mc-menu-btn{
  appearance:none;cursor:pointer;
  width:100%;
  padding:.6rem 1.1rem;
  border:2px solid;
  border-color:#9a9a9a #3a3a3a #3a3a3a #9a9a9a;
  background:#6f6f6f;
  box-shadow:inset 0 0 0 1px #000,0 2px 0 rgba(0,0,0,.4);
  transition:transform .08s steps(2),background-color .1s,border-color .1s;
  flex:none;
}
.mc-menu-btn:hover{background:#858585;border-color:#c0c0c0 #4a4a4a #4a4a4a #c0c0c0}
.mc-menu-btn:active{border-color:#3a3a3a #9a9a9a #9a9a9a #3a3a3a;transform:translateY(2px)}
.mc-menu-btn-inner{display:flex;flex-direction:column;gap:.12rem;align-items:center}
.mc-menu-btn-label{color:#fff;font-size:1rem;letter-spacing:.14em;text-shadow:2px 2px 0 #373737}
.mc-menu-btn-en{color:#d9d9d9;font-size:.58rem;letter-spacing:.28em;text-shadow:1px 1px 0 #373737}
.mc-menu-bottom{
  display:flex;flex-direction:column;align-items:center;gap:1rem;margin-top:.8rem;
}
.mc-menu-ver{color:#e8e8e8;font-size:.68rem;letter-spacing:.16em;text-shadow:1px 1px 0 #000;opacity:.85}
.mc-menu-actions{display:flex;gap:.6rem}
.mc-menu-ico{
  appearance:none;cursor:pointer;
  min-width:40px;height:40px;padding:0 .6rem;
  border:2px solid;border-color:#9a9a9a #3a3a3a #3a3a3a #9a9a9a;
  background:#6f6f6f;color:#fff;font-size:1rem;line-height:1;
  box-shadow:inset 0 0 0 1px #000;
  transition:transform .08s steps(2),background-color .1s;
}
.mc-menu-ico:hover{background:#858585}
.mc-menu-ico:active{border-color:#3a3a3a #9a9a9a #9a9a9a #3a3a3a;transform:translateY(2px)}

/* 存档选择弹窗 */
.mc-save,.mc-settings{position:fixed;inset:0;z-index:88;display:flex;align-items:center;justify-content:center;animation:mc-death-in .22s steps(3) both}
.mc-save-vignette{position:absolute;inset:0;background:rgba(0,0,0,.72)}
.mc-save-panel{
  position:relative;
  width:min(680px,calc(100vw - 2rem));
  max-height:calc(100vh - 4rem);overflow-y:auto;
  padding:1.6rem 1.8rem;
  border:3px solid;border-color:#c6c6c6 #3a3a3a #3a3a3a #c6c6c6;
  background:linear-gradient(180deg,#2a2a2a 0%,#1a1a1a 100%);
  box-shadow:inset 0 0 0 1px #000,0 12px 40px rgba(0,0,0,.6);
  animation:mc-death-panel-in .35s cubic-bezier(.2,.9,.25,1) both;
}
.mc-save-title{color:#fff;font-size:1.3rem;letter-spacing:.1em;text-shadow:2px 2px 0 #000;text-align:center}
.mc-save-sub{color:#b8b8b8;font-size:.72rem;letter-spacing:.18em;text-align:center;margin-top:.4rem;margin-bottom:1.2rem}
.mc-save-list{display:flex;flex-direction:column;gap:.7rem}
.mc-save-slot{
  display:grid;grid-template-columns:56px 1fr auto;grid-template-areas:"img info enter" "img desc enter";
  gap:.2rem .9rem;align-items:center;
  padding:.7rem .9rem;
  border:2px solid #4a4a4a;background:#242424;
  transition:border-color .12s,background-color .12s;
}
.mc-save-slot:hover{border-color:#9a9a9a;background:#2e2e2e}
.mc-save-img{grid-area:img;width:56px;height:56px;image-rendering:pixelated;background-size:cover;border:2px solid #000}
.mc-save-img-dirt{background:repeating-linear-gradient(45deg,#7a5230 0 8px,#6b4528 8px 16px)}
.mc-save-img-grass{background:linear-gradient(180deg,#5ea23a 0 40%,#7a5230 40% 100%)}
.mc-save-img-stone{background:repeating-conic-gradient(#8a8a8a 0 25%,#7a7a7a 0 50%) 0 0/12px 12px}
.mc-save-info{grid-area:info;display:flex;flex-direction:column;gap:.15rem;min-width:0}
.mc-save-name{color:#fff;font-size:.92rem;letter-spacing:.06em;text-shadow:1px 1px 0 #000}
.mc-save-meta{color:#9a9a9a;font-size:.68rem;letter-spacing:.1em}
.mc-save-desc{grid-area:desc;color:#c9c9c9;font-size:.74rem;line-height:1.4}
.mc-save-enter{grid-area:enter;width:auto;min-width:88px;padding:.5rem 1rem}
.mc-save-link{color:inherit;text-decoration:none;font-size:.85rem;letter-spacing:.12em;text-shadow:2px 2px 0 #373737}
.mc-save-close{
  appearance:none;cursor:pointer;
  display:block;margin:1.2rem auto 0;
  padding:.6rem 1.8rem;
  border:2px solid;border-color:#9a9a9a #3a3a3a #3a3a3a #9a9a9a;
  background:#6f6f6f;color:#fff;font-size:.82rem;letter-spacing:.12em;
  box-shadow:inset 0 0 0 1px #000;text-shadow:1px 1px 0 #373737;
}
.mc-save-close:hover{background:#858585}

/* 设置面板 */
.mc-settings-group{color:#c9b46a;font-size:.68rem;letter-spacing:.2em;margin:1rem 0 .5rem;text-shadow:1px 1px 0 #000}
.mc-settings-group:first-of-type{margin-top:1.2rem}
.mc-settings-opts{display:flex;flex-wrap:wrap;gap:.5rem}
.mc-settings-opt{
  appearance:none;cursor:pointer;
  padding:.5rem 1rem;
  border:2px solid #4a4a4a;background:#242424;color:#d9d9d9;
  font-size:.82rem;letter-spacing:.08em;
  transition:border-color .1s,background-color .1s,color .1s;
}
.mc-settings-opt:hover{border-color:#9a9a9a;color:#fff}
.mc-settings-opt-on{border-color:#ffd94a;background:#3a3420;color:#ffe98a}
@media (prefers-reduced-motion:reduce){.mc-menu,.mc-save,.mc-settings,.mc-save-panel{animation:none}}

`;
fs.writeFileSync(path.join(root, 'assets', 'offline-patch.css'), patchCss, 'utf8');

let bundle = shim;
modules.forEach((mod, idx) => {
  const varName = `__sqMod${idx}`;
  let body = stripModuleSyntax(mod.code);
  // 让路由库与入口通过兼容层读取 location / history
  body = body.replace(/window\.location/g, 'window.__sqFileWindow.location');
  body = body.replace(/document\.defaultView/g, 'window.__sqFileWindow');
  body = body.replace(/\/fonts\/fusion-pixel-latin\.woff2/g, latinUrl);
  body = body.replace(/\/fonts\/fusion-pixel-cjk\.woff2/g, cjkUrl);
  if (idx === modules.length - 1) body = applyPatches(body);

  let prelude = '';
  for (const imp of mod.imports) {
    const depIdx = modules.findIndex((m) => m.file === imp.file);
    if (depIdx < 0) throw new Error(`Unknown dependency: ${imp.file}`);
    for (const b of imp.binds) {
      prelude += `var ${b.local}=__sqMod${depIdx}.${b.imp};`;
    }
  }
  const ret = Object.entries(mod.exports)
    .map(([exported, local]) => `${exported}:${local}`)
    .join(',');
  bundle += `var ${varName}=(function(){${prelude}${body}return {${ret}};})();\n`;
});

fs.writeFileSync(path.join(root, 'app-file.js'), bundle, 'utf8');

const pages = [
  ['index.html', '/'],
  ['practice.html', '/practice'],
  ['discussion.html', '/discussion'],
  ['quotes.html', '/quotes'],
  ['gaokao.html', '/gaokao'],
  ['picker.html', '/picker'],
  ['essay.html', '/essay'],
  ['poster.html', '/poster'],
  ['games.html', '/games'],
  ['words.html', '/words'],
  ['reaction.html', '/reaction'],
  ['library.html', '/library'],
];

for (const [file, route] of pages) {
  let html = read(path.join(root, 'scripts', 'original-pages', file));
  html = html.replace(/<link rel="preload"[^>]*fusion-pixel[^>]*\/?>/g, '');
  html = html.replace(/<script type="module"[^>]*><\/script>/g, '');
  html = html.replace(/<link rel="modulepreload"[^>]*\/?>/g, '');
  html = html.replace(/<link rel="stylesheet"[^>]*\/?>/g, '');
  const inject = `    <link rel="stylesheet" href="./assets/${styleFile}">\n` +
    `    <link rel="stylesheet" href="./assets/offline-patch.css">\n` +
    `    <script>window.__sqInitialPath=${JSON.stringify(route)};</script>\n` +
    `    <script src="./app-file.js" defer></script>`;
  html = html.replace('  </head>', `${inject}\n  </head>`);
  fs.writeFileSync(path.join(root, file), html, 'utf8');
}

console.log(`Generated app-file.js (${Math.round(bundle.length / 1024)} KB) and ${pages.length} HTML pages.`);
