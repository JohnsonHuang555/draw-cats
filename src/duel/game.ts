export interface Card {
  id: number;
  rarity: number;
  atlas: number;
  tile: number;
  moves: number[];
  skill: number;
  name: string;
  price: number;
}
interface Copy {
  id: number;
  i: number;
}
interface Side {
  hand: Copy[];
  pile: Copy[];
  known: Copy[];
  wins: number;
  deck: number[];
}
// Earlier saves stored a text summary. New rounds retain only cards actually
// revealed by this play, even after they leave the current hand.
export type SkillEffect =
  | { kind: 'seen'; ids: number[] }
  | { kind: 'blocked' | 'missed' | 'empty' | 'guard' | 'idle' };
type Effect = SkillEffect | string;
function validEffect(value: Effect) {
  if (typeof value === 'string') return !value.includes('<');
  if (value.kind === 'seen')
    return (
      Array.isArray(value.ids) &&
      value.ids.length > 0 &&
      value.ids.length <= 2 &&
      value.ids.every((id) => Number.isInteger(id) && !!getCard(id))
    );
  return ['blocked', 'missed', 'empty', 'guard', 'idle'].includes(value.kind);
}
export interface Round {
  me: Copy;
  cpu: Copy;
  m: number;
  n: number;
  res: number;
  draw: boolean;
  mine: Effect;
  theirs: Effect;
}
export interface Battle {
  me: Side;
  cpu: Side;
  bot: number;
  log: Round[];
  plan: { i: number; m: number };
  done: boolean;
  reveal?: boolean;
  reward?: number;
}
interface State {
  fish: number;
  streak: number;
  pity: number;
  held: Record<string, number>;
  deck: number[];
  locked: Record<number, boolean>;
  opponent: number;
  day: string;
  quests: number[];
  claimed: number[];
  lastDraw?: number[];
  pending?: { ids: number[]; index: number };
  battle?: Battle | null;
}
const key = 'meow-duel-3.0',
  suits = ['石頭', '剪刀', '布'],
  ranks = ['N', 'R', 'SR', 'SSR'];
const names = ['橘貓', '黑貓', '白貓', '灰斑', '賓士貓'],
  styles = ['極簡', '紙雕', '迷因', '貼圖'];
const specials =
  '比讚部長 發呆隊長 半夜開唱 罐頭富翁 已讀不回 週一早八 黑夜司機 靈魂離線 無聲抗議 摸魚高手 加班畫家 打卡失敗 雪球特派員 空白考卷 哈欠冠軍 奶油大師 放空宇航員 起床氣 斑斑偵探 靜音模式 怪獸來電 窩在家 購物車滿了 飯碗空了 禮服紳士 會議遲到 洗澡警報 罐罐經理 當機總裁 年終獎金 橘子船長 黑糖店長 雪白魔術師 灰灰歌手 西裝裁縫 外送員 魚乾大盜 夢遊家 紅帽律師 午睡之王'.split(
    ' ',
  );
const skills = ['偷瞄', '讀心', '拆信', '安靜'],
  tips = [
    '出牌後，查看對手一張未公開的手牌。',
    '落敗後，查看對手最多兩張未公開的手牌。',
    '平手時，查看對手剛補進的牌。',
    '本回合阻止對手的偵查技能。',
  ];
const rng = (n: number) => Math.floor(Math.random() * n);
function shuffle<T>(a: T[]) {
  a = a.slice();
  for (let i = a.length - 1; i > 0; i--) {
    let j = rng(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
// IDs and atlas coordinates are persisted by the V3 saves. Keep this order stable.
const cards: Card[] = [];
function add(
  r: number,
  z: number,
  p: number,
  m: number[],
  skill = -1,
  name = '',
) {
  let id = cards.length;
  cards.push({
    id,
    rarity: r,
    atlas: z,
    tile: p,
    moves: m,
    skill,
    name:
      name ||
      ['笑笑', '放空', '哈欠', '暖帽', '毛球', '貪睡'][p % 6] +
        names[Math.floor(p / 6)],
    price: [10, 25, m.length === 2 ? 120 : 80, m.length === 2 ? 450 : 300][r],
  });
}
for (let r = 0; r < 4; r++)
  for (let z = 0; z < 3; z++)
    for (let p = 0; p < 30; p++) {
      let x = (p * 7 + z * 11 + r * 13) % 30,
        u = (p + Math.floor(p / 3) + z + r) % 3;
      add(
        r,
        z,
        p,
        x < [0, 0, 9, 18][r] ? [u, (u + 1 + (x % 2)) % 3].sort() : [u],
      );
    }
specials.forEach((n, i) =>
  add(
    i < 16 ? 0 : i < 28 ? 1 : i < 36 ? 2 : 3,
    i < 30 ? 2 : 3,
    i < 30 ? i : [3, 9, 15, 21, 27, 0, 6, 12, 18, 24][i - 30],
    [i % 3],
    i % 4,
    n,
  ),
);
const getCard = (id: number) => cards[id],
  seq = (n: number) => Array.from({ length: n }, (_, i) => i),
  freq = (a: (number | string)[]) =>
    a.reduce<Record<string, number>>(
      (o, i) => ((o[i] = (o[i] || 0) + 1), o),
      {},
    );
const starter = [0, 2, 4, 10, 12, 14, 25, 27, 360, 361];
const starterDual = 181;
const tier = [30, 36, 45, 54, 60, 75, 75, 75, 75, 90];
const day = () => new Date().toLocaleDateString('sv-SE');
function fresh(): State {
  return {
    fish: 1500,
    streak: 0,
    pity: 0,
    held: freq([...starter, starterDual]),
    deck: starter.slice(),
    locked: {},
    battle: null,
    opponent: 0,
    day: '',
    quests: [],
    claimed: [],
  };
}
function validateSave(data: State) {
  const count = (v: number) => Number.isSafeInteger(v) && v >= 0;
  const validId = (id: number) => count(id) && id < cards.length;
  const deck = (ids: number[]) =>
    Array.isArray(ids) && ids.length === 10 && ids.every(validId);
  const validSide = (side: Side) =>
    deck(side.deck) &&
    count(side.wins) &&
    side.wins <= 3 &&
    [side.hand, side.known, side.pile].every(
      (list) =>
        Array.isArray(list) &&
        list.every(
          (c) => validId(c.id) && count(c.i) && side.deck[c.i] === c.id,
        ),
    );
  const b = data.battle,
    pending = data.pending;
  if (
    ![data.fish, data.streak, data.pity, data.opponent].every(count) ||
    data.opponent > 2 ||
    !deck(data.deck) ||
    !data.held ||
    !data.locked ||
    !Object.entries(data.held).every(
      ([id, n]) => validId(Number(id)) && count(n),
    ) ||
    !Array.isArray(data.claimed) ||
    !Array.isArray(data.quests) ||
    !data.quests.every(count) ||
    (data.lastDraw && !data.lastDraw.every(validId)) ||
    (pending &&
      (b ||
        ![1, 10].includes(pending.ids.length) ||
        !pending.ids.every(validId) ||
        !count(pending.index) ||
        pending.index > pending.ids.length)) ||
    (b &&
      (!validSide(b.me) ||
        !validSide(b.cpu) ||
        !count(b.bot) ||
        b.bot > 2 ||
        !b.plan ||
        !b.log.every(
          (r) =>
            validId(r.me.id) &&
            validId(r.cpu.id) &&
            [r.mine, r.theirs].every(validEffect),
        ) ||
        (b.done && !count(b.reward!))))
  )
    throw Error('Invalid save');
}
let s = fresh(),
  persistent = true;

try {
  const raw = localStorage.getItem(key);
  if (raw) {
    const data: State = JSON.parse(raw);
    validateSave(data);
    s = data;
  }
} catch {
  persistent = false;
}
function today() {
  if (s.day !== day()) {
    s.day = day();
    s.quests = [1, 0, 0, 0, 0];
    s.claimed = [];
  }
}
function save() {
  if (!persistent) return;
  try {
    localStorage.setItem(key, JSON.stringify(s));
  } catch {
    persistent = false;
  }
}
const limits = (a: number[]) => [
  a.filter((i) => getCard(i).rarity >= 2).length,
  a.filter((i) => getCard(i).rarity === 3).length,
  a.filter((i) => getCard(i).moves.length === 2).length,
  a.filter((i) => getCard(i).skill >= 0).length,
];
function problem(a: number[]) {
  if (a.length > 10) return '牌庫已滿，請先移除一張';
  for (let [id, n] of Object.entries(freq(a))) {
    if (n > 2) return '相同編號最多兩張';
    if (n > (s.held[id] || 0)) return '持有張數不足';
  }
  let [h, r, d, m] = limits(a);
  return r > 2
    ? 'SSR 最多兩張'
    : h > 3
      ? 'SR 與 SSR 合計最多三張'
      : d > 2
        ? '雙屬性最多兩張'
        : m > 2
          ? '迷因技能卡最多兩張'
          : '';
}
function draw(ten: boolean) {
  if (s.pending || s.battle) return [];
  const cost = ten ? 900 : 100;
  if (s.fish < cost) return [];
  s.fish -= cost;
  let ids: number[] = [];
  for (let k = 0; k < (ten ? 10 : 1); k++) {
    let x = Math.random(),
      r = s.pity >= 89 ? 3 : x < 0.6 ? 0 : x < 0.9 ? 1 : x < 0.985 ? 2 : 3;
    if (k === 9 && r < 2 && ids.every((i) => getCard(i).rarity < 2))
      r = Math.random() < 0.15 ? 3 : 2;
    s.pity = r === 3 ? 0 : s.pity + 1;
    let t = Math.random(),
      z = t < 0.5 ? 0 : t < 0.8 ? 1 : 2,
      skill = Math.random() < 0.3;
    let pool = cards.filter(
      (c) =>
        c.rarity === r && (skill ? c.skill >= 0 : c.skill < 0 && c.atlas === z),
    );
    let id = pool[rng(pool.length)].id;
    s.held[id] = (s.held[id] || 0) + 1;
    ids.push(id);
  }
  s.pending = { ids, index: 0 };
  save();
  return ids;
}
const reserved = freq([...starter, starterDual]);
function available(id: number) {
  return s.locked[id]
    ? 0
    : Math.max(
        0,
        (s.held[id] || 0) - Math.max(reserved[id] || 0, freq(s.deck)[id] || 0),
      );
}
function sell(id: number) {
  if (!available(id)) return false;
  s.held[id]--;
  s.fish += getCard(id).price;
  save();
  return true;
}
function outcome(a: number, b: number) {
  return a === b ? 0 : (a + 1) % 3 === b ? 1 : -1;
}
function makeDeck(pattern: number[]) {
  const used: number[] = [];
  for (let move of pattern) {
    let pool = cards.filter(
      (c) =>
        c.rarity < 2 &&
        c.skill < 0 &&
        c.moves[0] === move &&
        !used.includes(c.id),
    );
    used.push(pool[rng(pool.length)].id);
  }
  return used;
}
const bots = ['橘子新手', '固執黑糖', '賓士偵探'];
function enemy(n: number) {
  if (!n) return makeDeck([0, 0, 0, 0, 1, 1, 1, 2, 2, 2]);
  if (n === 1) return [...makeDeck([0, 0, 0, 0, 0, 1, 2, 2]), 360, 361];
  return [
    ...makeDeck([0, 0, 1, 1, 2, 2]),
    369,
    370,
    ...['01', '12'].map(
      (k) => cards.find((c) => c.rarity === 2 && c.moves.join('') === k)!.id,
    ),
  ];
}
function side(deck: number[]): Side {
  const pile = shuffle(deck.map((id, i) => ({ id, i })));
  return {
    hand: pile.splice(0, 5),
    pile,
    known: [],
    wins: 0,
    deck: deck.slice(),
  };
}
function plan({
  cpu,
  bot,
  me: { deck },
  log,
}: Pick<Battle, 'cpu' | 'bot' | 'me' | 'log'>) {
  let choices = cpu.hand.flatMap((card) =>
    getCard(card.id).moves.map((m) => ({ i: card.i, m })),
  );
  if (!bot) return choices[rng(choices.length)];
  if (bot === 1 && Math.random() < 0.65) {
    let rocks = choices.filter((x) => x.m === 0);
    if (rocks.length) return rocks[rng(rocks.length)];
  }
  if (bot === 2) {
    // Only public deck composition, previously played cards and legally revealed cards.
    const used = freq(log.map((x) => x.me.id)),
      known = cpu.known;
    let pool = deck.filter((i) => {
      if (used[i]) {
        used[i]--;
        return false;
      }
      return true;
    });
    let info = pool
      .map((id) => getCard(id).moves)
      .concat(
        known.flatMap((k) => [
          getCard(k.id).moves,
          getCard(k.id).moves,
          getCard(k.id).moves,
        ]),
      );
    const rate = (x: { m: number }) =>
      info.reduce(
        (v, ms) => v + ms.reduce((t, m) => t + outcome(x.m, m), 0) / ms.length,
        0,
      ) +
      Math.random() * 1.8;
    return choices
      .map((c) => ({ ...c, v: rate(c) }))
      .sort((x, y) => y.v - x.v)[0];
  }
  return choices[rng(choices.length)];
}
function start() {
  if (s.pending || s.battle || s.deck.length !== 10 || problem(s.deck)) return;
  const initial = {
    me: side(s.deck),
    cpu: side(enemy(s.opponent)),
    bot: s.opponent,
    log: [],
    done: false,
  };
  s.battle = { ...initial, plan: plan(initial) };
  save();
}
function spy(
  a: Side,
  d: Side,
  c: Copy,
  other: Copy,
  res: number,
  replacement?: Copy,
): Effect {
  a.known = a.known.filter((x) => x.i !== other.i);
  const k = getCard(c.id).skill;
  if (k < 0) return '';
  const otherSkill = getCard(other.id).skill;
  if (k === 3)
    return { kind: otherSkill >= 0 && otherSkill < 3 ? 'guard' : 'idle' };
  if (otherSkill === 3) return { kind: 'blocked' };
  let targets = shuffle(
    d.hand.filter((x) => !a.known.some((y) => y.i === x.i)),
  );
  if ((k === 1 && res !== -1) || (k === 2 && res !== 0))
    return { kind: 'missed' };
  let news =
    k === 2
      ? replacement
        ? [replacement]
        : []
      : targets.slice(0, k === 1 ? 2 : 1);
  a.known.push(...news);
  return news.length
    ? { kind: 'seen', ids: news.map((copy) => copy.id) }
    : { kind: 'empty' };
}
function settle(b: Battle) {
  if (b.done) return;
  const delta = b.me.wins - b.cpu.wins;
  b.done = true;
  b.reward = 0;
  s.quests[1]++;
  if (delta > 0) {
    s.streak++;
    s.quests[2]++;
    s.quests[4] = Math.max(s.quests[4], s.streak);
    b.reward = tier[Math.min(9, s.streak - 1)];
    s.fish += b.reward;
  }
  if (delta < 0) s.streak = 0;
}
function play(i: number, m: number) {
  const b = s.battle;
  if (!b || b.done || b.reveal) return;
  let a = b.me,
    d = b.cpu,
    p = b.plan;
  let me = a.hand.find((x) => x.i === i),
    cpu = d.hand.find((x) => x.i === p.i);
  if (!cpu || !me || !getCard(me.id).moves.includes(m)) return;
  today();
  a.hand.splice(a.hand.indexOf(me), 1);
  d.hand.splice(d.hand.indexOf(cpu), 1);
  let res = outcome(m, p.m),
    aa,
    dd;
  if (res > 0) {
    a.wins++;
    if (m === 1) s.quests[3]++;
  } else if (res < 0) d.wins++;
  else if (a.pile.length && d.pile.length) {
    aa = a.pile.shift()!;
    dd = d.pile.shift()!;
    a.hand.push(aa);
    d.hand.push(dd);
  }
  let mine = spy(a, d, me, cpu, res, dd),
    theirs = spy(d, a, cpu, me, -res, aa);
  b.log.push({ me, cpu, m, n: p.m, res, draw: !!aa, mine, theirs });
  b.reveal = true;
  if (a.wins === 3 || d.wins === 3 || !a.hand.length) settle(b);
  else b.plan = plan(b);
  save();
}
const tasks: [string, number, number][] = [
  ['每日登入', 1, 100],
  ['完成 3 場', 3, 30],
  ['贏得 2 場', 2, 50],
  ['用剪刀贏 3 回合', 3, 30],
  ['達到 2 連勝', 2, 50],
  ['完成四項對戰任務', 4, 100],
];
function progress(i: number) {
  return i === 5
    ? [1, 2, 3, 4].filter((k) => s.quests[k] >= tasks[k][1]).length
    : s.quests[i];
}
function claim(i: number) {
  today();
  if (progress(i) >= tasks[i][1] && !s.claimed.includes(i)) {
    s.fish += tasks[i][2];
    s.claimed.push(i);
    save();
  }
}
export {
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
  cards,
  fresh,
  outcome,
  side,
  settle,
};
