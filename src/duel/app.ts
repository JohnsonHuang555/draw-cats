import './game.css';
import './battle.css';
import { signs, fishIcon, lockIcon, skillIcon, paw, navIcon } from './icons';
import {
  type Battle,
  type Round,
  type Card,
  s,
  persistent,
  today,
  save,
  suits,
  ranks,
  styles,
  skills,
  tips,
  getCard,
  seq,
  freq,
  starter,
  starterDual,
  tier,
  limits,
  problem,
  draw,
  available,
  sell,
  bots,
  enemy,
  start,
  play,
  tasks,
  progress,
  claim,
} from './game';
import { clearFX, show3D, openingEffect } from './stage';
const $ = (id: string) => document.getElementById(id)!;
const acts: Array<() => void> = [];
function btn(label: string, fn: () => void, cls = '', disabled = false) {
  let id = acts.push(fn) - 1;
  return `<button class="${cls}" data-act="${id}" ${disabled ? 'disabled' : ''}>${label}</button>`;
}
let page = 0,
  editing: number[] | null = null,
  filter = -1,
  stock = true,
  logOpen = false,
  selected: number | null = null,
  lastDraw = s.lastDraw || [];
function go(n: number) {
  if (opening) return;
  window.scrollTo(0, 0);
  page = n;
  editing = null;
  filter = -1;
  stock = true;
  selected = null;
  render();
}
const num = (i: number) => String(i + 1).padStart(3, '0'),
  moves = (c: Card) => c.moves.map((x) => signs[x]).join(''),
  label = (c: Card) => c.moves.map((x) => suits[x]).join('／');
function art(z: number, p: number) {
  let row = Math.floor(p / 6),
    y = [0, 240, 480, 721, 945, 1145],
    h = y[row + 1] - y[row] - 6;
  let bg =
    z === 2
      ? 'background-size:' +
        137400 / 223 +
        '% ' +
        114500 / h +
        '%;background-position:' +
        (((p % 6) * 229 + 3) * 100) / 1151 +
        '% ' +
        ((y[row] + 3) * 100) / (1145 - h) +
        '%'
      : 'background-position:' + (p % 6) * 20 + '% ' + row * 25 + '%';
  return '<i class="art a' + z + '" style="' + bg + '"></i>';
}
function face(id: number, tag = '', actual = -1) {
  const c = getCard(id);
  return (
    '<span class="face r' +
    c.rarity +
    '"><span class="spread"><b>' +
    ranks[c.rarity] +
    '</b><small>#' +
    num(id) +
    '</small></span>' +
    art(c.atlas, c.tile) +
    '<strong>' +
    (actual < 0 ? moves(c) : signs[actual]) +
    '</strong><span class="caption">' +
    (c.skill < 0 ? c.name : '' + skillIcon + ' ' + skills[c.skill]) +
    '</span>' +
    (tag ? '<em>' + tag + '</em>' : '') +
    '</span>'
  );
}
const card = (id: number, fn: () => void, tag = '', cls = '') =>
  btn(face(id, tag), fn, 'card ' + cls);
function panel(body: string) {
  clearFX();
  $('overlay').innerHTML =
    '<section role="dialog" aria-modal="true" class="modal">' +
    body +
    '</section>';
  $('app').inert = true;
  $('overlay').scrollTop = 0;
}
function closePanel() {
  clearFX();
  $('overlay').innerHTML = '';
  $('app').inert = false;
}
function back() {
  return btn('返回', () => {
    closePanel();
    show3D();
  });
}
function info(id: number) {
  const c = getCard(id);
  panel(
    '<h2>' +
      c.name +
      '</h2><div class="hero">' +
      face(id) +
      '</div><p>' +
      styles[c.atlas] +
      ' · ' +
      label(c) +
      '</p><p>' +
      (c.skill >= 0
        ? '' + skillIcon + ' ' + skills[c.skill] + '　' + tips[c.skill]
        : c.moves.length === 2
          ? '雙屬性 · 每次出牌選一種'
          : '單屬性戰鬥卡') +
      '</p><p>持有 ' +
      s.held[id] +
      ' 張 ・ 可出售 ' +
      available(id) +
      ' 張</p><div class="buttons">' +
      back() +
      btn(s.locked[id] ? '解除鎖定' : '鎖定', () => {
        s.locked[id] = !s.locked[id];
        save();
        render();
        info(id);
      }) +
      btn(
        '賣一張 ＋' + c.price + ' ' + fishIcon + '',
        () =>
          panel(
            '<h2>出售 ' +
              c.name +
              '？</h2><p>#' +
              num(id) +
              ' ・ ' +
              label(c) +
              ' ・ 可得 ' +
              c.price +
              ' ' +
              fishIcon +
              '</p><p>圖鑑保留紀錄，卡片無法取回。</p>' +
              btn('取消', () => info(id)) +
              btn(
                '確定出售',
                () => {
                  sell(id);
                  render();
                },
                'red',
              ),
          ),
        'primary',
        !available(id),
      ) +
      '</div>',
  );
}
function countText(deck: number[]) {
  let groups = freq(deck.map((i) => getCard(i).moves.join('')));
  return Object.entries(groups)
    .map(
      ([ms, n]) =>
        '<span class="chip">' +
        ms
          .split('')
          .map((m) => signs[Number(m)])
          .join('') +
        ' ' +
        n +
        '</span>',
    )
    .join('');
}
function rules() {
  panel(
    `<h2>先贏三回合</h2><p>${signs[0]} 石頭勝剪刀　${signs[1]} 剪刀勝布　${signs[2]} 布勝石頭</p><p>十張牌洗牌抽五張。雙方先鎖定招式，再同時翻牌。雙屬性只選一招，無法事後更改。</p><p>勝負都消耗出牌，只有平手各補一張。牌庫空了就不補。先拿三勝者贏，手牌用完則比勝場，同分和局。</p><p>${skillIcon} 迷因貓是單屬性技能卡，每副最多兩張。偵查只揭露卡面，不會揭露出招。</p>` +
      skills
        .map((k, i) => '<p><b>' + k + '</b>　' + tips[i] + '</p>')
        .join('') +
      '<p>勝利依連勝獎勵 30、36、45、54、60、75（6～9 勝）、90（10 勝起）小魚乾。敗北或認輸歸零，和局保留連勝。對戰不扣卡。</p>' +
      back(),
  );
}
function tryDeck() {
  const deck = starter.slice();
  deck[0] = starterDual;
  editing = deck;
  page = 1;
  filter = -1;
  render();
}
const rival = (i: number) =>
  '<i class="rival cat' + i + '" aria-hidden="true"></i>';
const meter = (n: number, max: number) =>
  '<span class="meter"><i style="width:' +
  Math.min(100, (100 * n) / max) +
  '%"></i></span>';
const petals =
  '<span class="petals" aria-hidden="true">' +
  seq(7)
    .map((i) => '<i style="--i:' + i + '"></i>')
    .join('') +
  '</span>';
function lobby() {
  return (
    '<div class="welcome">' +
    petals +
    '<div><small>にゃんこピクニック</small><h1>櫻花<span>野餐會</span></h1><p>抽五張，先贏三回合<br>連勝獎勵最高三倍</p></div></div><section><div class="spread"><h2>挑選對手</h2>' +
    btn('對戰規則', rules) +
    '</div><div class="opponents">' +
    bots
      .map((n, i) =>
        btn(
          rival(i) +
            '<b>' +
            n +
            '</b><small>' +
            ['隨機出牌', '偏好石頭', '觀察牌況'][i] +
            '</small>',
          () => {
            s.opponent = i;
            save();
            render();
          },
          s.opponent === i ? 'pick' : '',
        ),
      )
      .join('') +
    '</div><div class="deckrow"><span>對手</span>' +
    countText(enemy(s.opponent)) +
    '</div><div class="deckrow"><span>我方</span>' +
    countText(s.deck) +
    '</div><div class="buttons">' +
    btn('編輯牌庫', () => go(1)) +
    btn(
      '開始對戰　＋' + tier[Math.min(s.streak, 9)] + ' ' + fishIcon + '',
      () => {
        start();
        render();
      },
      'primary',
    ) +
    '</div></section>'
  );
}
function effectSummary(round: Round, own: boolean) {
  const effect = own ? round.mine : round.theirs;
  if (!effect) return '';
  const source = getCard((own ? round.me : round.cpu).id);
  const actor = own ? '我方' : '對手';
  const target = own ? '對手' : '我方';
  const name = skills[source.skill];
  if (typeof effect === 'string')
    return `<div class="effect legacy">${actor} · ${effect}</div>`;
  const titles = {
    seen:
      effect.kind === 'seen'
        ? '看見' + target + ' ' + effect.ids.length + ' 張牌'
        : '',
    guard: '防禦成功',
    blocked: '被封鎖',
    missed: '未觸發',
    empty: '無目標',
    idle: '防禦就緒',
  };
  const detail = () => {
    switch (effect.kind) {
      case 'blocked':
        return target + '使用「安靜」，偵查失敗';
      case 'guard':
        return '成功阻止' + target + '偵查手牌';
      case 'idle':
        return target + '這回合沒有使用偵查技能';
      case 'missed':
        return source.skill === 1 ? '只有落敗時才能讀心' : '只有平手時才能拆信';
      case 'empty':
        return source.skill === 2
          ? '牌庫已空，沒有新補的牌'
          : target + '沒有未公開的手牌';
      case 'seen':
        return `<div class="intel-cards">${effect.ids
          .map((id) => {
            const card = getCard(id);
            return `<span>${art(card.atlas, card.tile)}${card.name}<i>${moves(card)}</i></span>`;
          })
          .join('')}</div>`;
    }
  };
  return `<div class="effect ${own ? 'friendly' : 'opposing'} ${effect.kind}">
 <div class="effect-title"><b>${actor}</b>${effect.kind === 'blocked' || source.skill === 3 ? lockIcon : skillIcon}<strong>${name}</strong><span>${titles[effect.kind]}</span></div>
 <div class="effect-detail">${detail()}</div></div>`;
}
function effects(round: Round) {
  return effectSummary(round, true) + effectSummary(round, false);
}
function history(b: Battle) {
  return (
    '<details ' +
    (logOpen ? 'open' : '') +
    ' data-log><summary>已出牌紀錄　' +
    b.log.length +
    ' 回合</summary>' +
    b.log
      .map(
        (x, j) =>
          '<p>' +
          (j + 1) +
          '　' +
          moves(getCard(x.me.id)) +
          ' → ' +
          signs[x.m] +
          '　' +
          verdict(x.res) +
          '　' +
          signs[x.n] +
          ' ← ' +
          moves(getCard(x.cpu.id)) +
          '</p>' +
          effects(x),
      )
      .join('') +
    '</details>'
  );
}
const verdict = (x: number) => (x === 0 ? '平手' : x > 0 ? '勝利' : '落敗');
const pips = (n: number) =>
  '<span class="pips">' +
  seq(3)
    .map((i) => '<i class="' + (i < n ? 'won' : '') + '"></i>')
    .join('') +
  '</span>';

function concedeButton() {
  return btn(
    '認輸',
    () =>
      panel(
        '<h2>確定認輸？</h2><p>連勝會歸零，這場不計入任務。</p>' +
          back() +
          btn(
            '認輸離場',
            () => {
              s.streak = 0;
              s.battle = null;
              save();
              go(0);
            },
            'red',
          ),
      ),
    'quiet',
  );
}
function showIntel(b: Battle) {
  const a = b.me,
    d = b.cpu;
  let h =
    '<div class="stats"><div class="spread"><b>對手開局牌庫</b>' +
    btn('規則', rules) +
    '</div><div class="row">' +
    countText(d.deck) +
    '</div><p>對手手牌 ' +
    d.hand.length +
    '　剩餘牌庫 ' +
    d.pile.length +
    '　技能卡 ' +
    limits(d.deck)[3] +
    '</p>';
  h +=
    '<details><summary>查看雙方剩餘屬性</summary>' +
    (
      [
        [d, '對方'],
        [a, '我方'],
      ] as const
    )
      .map(([who, title]) => {
        const left = who.deck.slice();
        for (let item of b.log)
          left.splice(left.indexOf((who === d ? item.cpu : item.me).id), 1);
        return '<p>' + title + ' ' + (countText(left) || '已用完') + '</p>';
      })
      .join('') +
    '<small>包含手牌與未抽到的牌</small></details>';
  if (a.known.length)
    h +=
      '<p>已偵查　' +
      a.known
        .map((k) => getCard(k.id).name + ' ' + moves(getCard(k.id)))
        .join('、') +
      '</p>';
  if (d.known.length)
    h +=
      '<p>對手已看見　' +
      d.known
        .map((k) => getCard(k.id).name + ' ' + moves(getCard(k.id)))
        .join('、') +
      '</p>';
  h += history(b) + '</div>';

  panel(h + back());
}

function handCard(id: number, index: number) {
  const c = getCard(id);
  const active = index === selected;
  const action =
    acts.push(() => {
      selected = active ? null : index;
      render();
      document
        .querySelector<HTMLElement>('.hand [data-slot="' + index + '"]')
        ?.focus({ preventScroll: true });
    }) - 1;
  const caption = c.skill < 0 ? c.name : skillIcon + skills[c.skill];
  return `<button type="button" class="card" aria-pressed="${active}" data-slot="${index}" data-act="${action}">
 <span class="face r${c.rarity}">
 ${art(c.atlas, c.tile)}
 <span class="move-badge">${moves(c)}</span>
 <span class="hand-name">${caption}</span>
 </span></button>`;
}

function commandBar(a: Battle['me']) {
  const chosen = a.hand.find((k) => k.i === selected);
  if (!chosen)
    return '<div class="command idle">選一張手牌，查看招式與技能</div>';
  const c = getCard(chosen.id);
  const description =
    c.skill >= 0
      ? tips[c.skill]
      : c.moves.length === 2
        ? '選一種招式出牌'
        : '確認後雙方同時翻牌';
  const controls = c.moves
    .map((m) =>
      btn(
        signs[m] + ' 出' + suits[m],
        () => {
          play(chosen.i, m);
          selected = null;
          render();
        },
        'primary',
      ),
    )
    .join('');
  return `<div class="command"><div aria-live="polite"><b>${ranks[c.rarity]} #${num(c.id)}　${c.name}</b><span>${description}</span></div><div class="buttons">${controls}</div></div>`;
}

function fight(b: Battle) {
  const a = b.me,
    d = b.cpu,
    x = b.log.at(-1);
  const round = b.log.length + (b.reveal ? 0 : 1);
  const intel = btn(
    '戰況' + (a.known.length ? ' · ' + a.known.length : ''),
    () => showIntel(b),
    'intel',
  );
  const menu = b.done ? btn('規則', rules) : concedeButton();
  let h =
    `<div class="round-bar">${menu}<strong>第 ${round} 回合</strong>${intel}</div>` +
    '<div class="score"><div><i class="player"></i>我方' +
    pips(a.wins) +
    '</div><b>' +
    a.wins +
    ' : ' +
    d.wins +
    '</b><div>' +
    rival(b.bot) +
    bots[b.bot] +
    pips(d.wins) +
    '</div></div>';
  if (b.reveal && x) {
    h +=
      '<div class="versus"><div>' +
      face(x.me.id, '我方', x.m) +
      '</div><div><h2>' +
      verdict(x.res) +
      '</h2><small>' +
      (!x.res
        ? x.draw
          ? '各補一張'
          : '無牌可補'
        : '第 ' + b.log.length + ' 回合') +
      '</small></div><div>' +
      face(x.cpu.id, '對手', x.n) +
      '</div></div>';
    if (x.mine || x.theirs)
      h += `<div class="skill-results" role="status" aria-label="技能結算">${effects(x)}</div>`;
    if (b.done)
      h +=
        '<section><h2>本場' +
        verdict(a.wins - d.wins) +
        '　＋' +
        b.reward +
        ' ' +
        fishIcon +
        '</h2><p>目前 ' +
        s.streak +
        ' 連勝</p>' +
        btn('回大廳', () => {
          s.battle = null;
          save();
          go(0);
        }) +
        btn(
          '再戰一場',
          () => {
            s.battle = null;
            start();
            render();
          },
          'primary',
        ) +
        '</section>';
    else
      h += btn(
        '下一回合 →',
        () => {
          b.reveal = false;
          save();
          render();
        },
        'primary',
      );
    return h;
  }

  const backs = d.hand.map(() => '<i></i>').join('');
  const hand = a.hand.map((k) => handCard(k.id, k.i)).join('');
  return (
    h +
    `<div class="arena">
 <div data-stage="duel" data-count="${d.hand.length}"><div class="backs">${backs}</div></div>
 <div class="enemy"><strong>${lockIcon} 對手已鎖定</strong><span>手牌 ${d.hand.length}　牌庫 ${d.pile.length}</span></div>
 </div>
 <div class="hand-heading"><b>我的手牌</b><span>${a.hand.length} 張 · 牌庫 ${a.pile.length}</span></div>
 <div class="hand" role="group" aria-label="我的手牌">${hand}</div>
 ${commandBar(a)}`
  );
}
function build() {
  if (!editing) editing = s.deck.slice();
  let [hi, ss, du, sp] = limits(editing);
  let h =
    '<section><div class="spread"><h2>我的牌庫 ' +
    editing.length +
    ' / 10</h2>' +
    btn('試配雙屬性', tryDeck) +
    btn('還原', () => {
      editing = null;
      render();
    }) +
    '</div><div>' +
    countText(editing) +
    '</div><p>SR 以上 ' +
    hi +
    '/3　SSR ' +
    ss +
    '/2　雙屬性 ' +
    du +
    '/2　技能 ' +
    sp +
    '/2</p><div class="grid five">' +
    editing
      .map((id, i) =>
        card(
          id,
          () => {
            editing!.splice(i, 1);
            render();
          },
          '移除',
        ),
      )
      .join('') +
    '</div><p>試配會用新手組搭配 #182 石頭／布，儲存才生效。點上方移除，點下方加入。相同編號最多兩張。</p>' +
    btn(
      '儲存牌庫',
      () => {
        s.deck = editing!.slice();
        save();
        go(0);
      },
      'primary',
      editing.length !== 10 || !!problem(editing),
    ) +
    '</section>';
  return h + inventory(true);
}
function inventory(edit: boolean) {
  let ids = Object.keys(s.held)
    .map(Number)
    .filter((i) => (!edit && !stock) || s.held[i] > 0)
    .filter(
      (i) =>
        filter < 0 ||
        (filter === 3 && getCard(i).skill >= 0) ||
        (filter === 4 && getCard(i).moves.length === 2) ||
        (filter < 3 && getCard(i).moves.includes(filter)),
    );
  let use = freq(editing || []);
  return (
    (edit
      ? ''
      : '<h2>貓咪圖鑑　' +
        Object.keys(s.held).length +
        ' / 400</h2>' +
        meter(Object.keys(s.held).length, 400) +
        '<p>點卡片可鎖定或出售。新手牌與牌庫用量會保留。' +
        skillIcon +
        ' 為迷因技能卡。</p>' +
        btn(stock ? '查看已解鎖紀錄' : '只看持有', () => {
          stock = !stock;
          render();
        })) +
    '<div class="filters">' +
    ['全部', ...signs, '技能', '雙屬性']
      .map((x, i) =>
        btn(
          x,
          () => {
            filter = i - 1;
            render();
          },
          filter === i - 1 ? 'pick' : '',
        ),
      )
      .join('') +
    '</div><div class="grid">' +
    ids
      .map((id) =>
        card(
          id,
          () => {
            if (!edit) return info(id);
            const err = problem([...editing!, id]);
            if (err) return panel('<h2>' + err + '</h2>' + back());
            editing!.push(id);
            render();
          },
          (s.locked[id] ? '' + lockIcon + '' : '') +
            (edit
              ? '可用 ' + (s.held[id] - (use[id] || 0))
              : '持有 ' + s.held[id]),
        ),
      )
      .join('') +
    '</div>' +
    (ids.length ? '' : '<p>沒有符合條件的卡片。</p>')
  );
}
function wrapper(n: string | number) {
  return (
    '<div class="packet"><div class="strip"></div><div class="rip"></div><div class="stamp">MEOW DUEL</div><i class="art picnic"></i><b>喵喵猜拳社</b><small>SAKURA　/　' +
    n +
    ' 張</small></div>'
  );
}
let opening: {
  stage: 'sealed' | 'tearing' | 'cards';
  ids: number[];
  index: number;
  quick?: boolean;
} | null = null;
function purchase(ten: boolean) {
  if (opening || s.battle || s.pending) return;
  const ids = draw(ten);
  if (ids.length) resumePack();
}
function resumePack() {
  const { ids, index } = s.pending!;
  page = 2;
  acts.length = 0;
  clearFX();
  $('app').innerHTML = '';
  $('overlay').classList.add('sealed');
  opening = { ids, stage: 'sealed', index: 0 };
  if (index > 0) {
    opening.index = index - 1;
    revealCard();
    return;
  }
  panel(
    '<div id="opening"><small>櫻花野餐包　 /　VOL. 01</small><div id="tear" data-stage="pack">' +
      wrapper(ids.length) +
      '</div><p>向右滑動，撕開卡包</p>' +
      btn('撕開卡包', rip, 'primary') +
      btn('快速開包', quick) +
      '</div>',
  );
  show3D();
  const zone = $('tear'),
    bag = zone.querySelector<HTMLElement>('.packet')!;
  let startX: number | null = null;
  zone.onpointerdown = (e) => {
    if (startX !== null || opening?.stage !== 'sealed') return;
    startX = e.clientX;
    zone.setPointerCapture(e.pointerId);
  };
  function moveStrip(f: number) {
    bag.style.setProperty('--p', f * 100 + '%');
    zone.style.setProperty('--amount', f * 58 + '%');
    openingEffect?.drag(f);
  }
  const drag = (e: PointerEvent) =>
    Math.max(0, Math.min(1, (e.clientX - startX!) / (bag.clientWidth * 0.62)));
  zone.onpointermove = (e) => {
    if (startX !== null) moveStrip(drag(e));
  };
  zone.onpointerup = (e) => {
    if (startX === null) return;
    if (drag(e) >= 1) rip();
    else moveStrip(0);
    startX = null;
  };
  zone.onpointercancel = () => {
    startX = null;
    moveStrip(0);
  };
}
function quick() {
  if (!opening) return;
  if (opening.stage === 'sealed') rip(true);
  else if (opening.stage === 'tearing') opening.quick = true;
  else summary();
}
function rip(fast = false) {
  const job = opening;
  if (job?.stage !== 'sealed') return;
  job.stage = 'tearing';
  job.quick = fast;
  openingEffect?.cut();
  $('tear').classList.add('torn');
  setTimeout(
    () => {
      if (job !== opening || job.stage !== 'tearing') return;
      if (job.quick) summary();
      else revealCard();
    },
    matchMedia('(prefers-reduced-motion: reduce)').matches
      ? 0
      : fast
        ? 350
        : 780,
  );
}
function revealCard() {
  const job = opening;
  if (!job || job.index >= job.ids.length) return summary();
  job.stage = 'cards';
  const id = job.ids[job.index++],
    c = getCard(id),
    end = job.index === job.ids.length;
  s.pending!.index = job.index;
  save();
  panel(
    '<div class="reveal rarity' +
      c.rarity +
      '"><small>第 ' +
      job.index +
      ' 張　/　共 ' +
      job.ids.length +
      ' 張</small><div data-stage="foil" data-id="' +
      id +
      '"><div class="hero">' +
      face(id) +
      '</div></div><div class="revealSigns">' +
      moves(c) +
      '</div><h2>' +
      c.name +
      '</h2><p>' +
      label(c) +
      '　·　' +
      (c.skill >= 0 ? tips[c.skill] : styles[c.atlas]) +
      '</p>' +
      btn(end ? '查看結果' : '下一張', end ? summary : revealCard, 'primary') +
      (end ? '' : btn('全部翻開', summary)) +
      '</div>',
  );
  show3D();
}
function summary() {
  if (!opening) return;
  lastDraw = opening.ids;
  s.lastDraw = lastDraw;
  delete s.pending;
  save();
  opening = null;
  $('overlay').classList.remove('sealed');
  render();
  $('results')?.scrollIntoView?.({ block: 'center' });
}

function shop() {
  return (
    '<section class="shop"><small>SAKURA　 /　VOL. 01</small><h2>櫻花野餐包</h2><div data-stage="pack">' +
    wrapper('1 或 10') +
    '</div><p>再 ' +
    (90 - s.pity) +
    ' 抽內必得 SSR　·　十連至少 SR</p><div class="buttons">' +
    [false, true]
      .map((t) =>
        btn(
          t ? '十連 900 ' + fishIcon + '' : '單抽 100 ' + fishIcon + '',
          () => purchase(t),
          'primary',
          s.fish < (t ? 900 : 100),
        ),
      )
      .join('') +
    '</div><details><summary>抽卡機率與賣價</summary><p>N 60%　R 30%　SR 8.5%　SSR 1.5%</p><p>每個稀有度有 30% 機會抽到單屬性技能卡。一般卡的 SR 有 30%、SSR 有 60% 為雙屬性。畫風不影響勝負。</p><p>十連抽若全為 N 或 R，最後一張改抽 SR 85% 或 SSR 15%。抽中 SSR 重置保底。</p><p>單屬性依序售 10、25、80、300。雙屬性售 120 或 450。</p></details></section>' +
    (lastDraw.length
      ? '<h2 id="results">上次開包</h2><div class="grid five pulls">' +
        lastDraw
          .map((id) => card(id, () => info(id), '持有 ' + s.held[id]))
          .join('') +
        '</div>'
      : '')
  );
}
function missions() {
  return (
    '<h2>每日任務</h2><small>依裝置時間，每日午夜更新</small>' +
    tasks
      .map(
        ([t, n, w], i) =>
          '<section class="spread task"><b>' +
          t +
          '　' +
          Math.min(progress(i), n) +
          '/' +
          n +
          meter(progress(i), n) +
          '</b>' +
          btn(
            s.claimed.includes(i) ? '已領取' : '＋' + w + ' ' + fishIcon + '',
            () => {
              claim(i);
              render();
            },
            'primary',
            s.claimed.includes(i) || progress(i) < n,
          ) +
          '</section>',
      )
      .join('')
  );
}
function render() {
  if (opening) return;
  today();
  save();
  closePanel();
  acts.length = 0;
  const warning = persistent ? '' : '<p>瀏覽器無法儲存，進度只保留至關閉。</p>';
  $('app').classList.toggle('battle', Boolean(s.battle));
  if (s.battle) {
    $('app').innerHTML = warning + fight(s.battle);
    show3D();
    return;
  }
  $('app').innerHTML =
    '<header class="spread"><b>' +
    paw +
    ' 喵喵猜拳社</b><span>' +
    s.streak +
    ' 連勝　' +
    fishIcon +
    ' ' +
    s.fish +
    '</span></header>' +
    warning +
    '<nav>' +
    ['對戰', '組牌', '抽卡', '收藏', '任務']
      .map((l, i) => btn(navIcon(i) + l, () => go(i), i === page ? 'pick' : ''))
      .join('') +
    '</nav>' +
    [lobby, build, shop, () => inventory(false), missions][page]() +
    '<footer>MEOW DUEL　 /　進度儲存在本機　<a href="?classic">經典版</a></footer>';
  show3D();
}
document.addEventListener(
  'toggle',
  (e) => {
    if (
      e.target instanceof HTMLDetailsElement &&
      e.target.matches('[data-log]')
    )
      logOpen = e.target.open;
  },
  true,
);
document.addEventListener('click', (e) => {
  if (!(e.target instanceof Element)) return;
  let b = e.target.closest<HTMLButtonElement>('button[data-act]');
  if (b && !b.disabled && (!opening || $('overlay').contains(b)))
    acts[Number(b.dataset.act)]?.();
});
if (s.pending?.ids?.length) resumePack();
else render();
