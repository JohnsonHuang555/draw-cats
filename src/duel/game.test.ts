import { beforeEach, expect, it, vi } from 'vitest';
import {
  s,
  fresh,
  today,
  claim,
  draw,
  cards,
  problem,
  start,
  play,
  side,
  outcome,
  settle,
  sell,
  starter,
} from './game';

beforeEach(() => {
  delete s.pending;
  Object.assign(s, fresh());
  today();
});

it('keeps stable artwork indices for the full collection and the reported hand', () => {
  expect(cards).toHaveLength(400);
  expect(cards.filter((c) => c.skill >= 0)).toHaveLength(40);
  expect(
    cards.every(
      (c) => c.atlas >= 0 && c.atlas < 4 && c.tile >= 0 && c.tile < 30,
    ),
  ).toBe(true);
  expect(
    [25, 0, 361, 4, 12].map((id) => [cards[id].atlas, cards[id].tile]),
  ).toEqual([
    [0, 25],
    [0, 0],
    [2, 1],
    [0, 4],
    [0, 12],
  ]);
});

it('charges once for a pending pack and guarantees a rare card even with worst rolls', () => {
  const random = vi.spyOn(Math, 'random').mockReturnValue(0);
  try {
    const ids = draw(true);
    expect(ids).toHaveLength(10);
    expect(cards[ids[9]].rarity).toBeGreaterThanOrEqual(2);
    expect(draw(false)).toEqual([]);
    expect(s.fish).toBe(600);
    expect(s.pending).toEqual({ ids, index: 0 });
    delete s.pending;
    expect(draw(true)).toEqual([]);
    s.pity = 89;
    expect(cards[draw(false)[0]].rarity).toBe(3);
    expect(s.pity).toBe(0);
  } finally {
    random.mockRestore();
  }
});

it('protects starter, locked and in-deck copies and pays each quest once', () => {
  claim(0);
  claim(0);
  expect(s.fish).toBe(1600);
  expect(sell(0)).toBe(false);
  s.held[1] = 2;
  s.deck[0] = 1;
  s.locked[1] = true;
  expect(sell(1)).toBe(false);
  s.locked[1] = false;
  expect(sell(1)).toBe(true);
  expect(sell(1)).toBe(false);
  expect(s.fish).toBe(1610);
});

it('enforces rarity, dual, skill, ownership and duplicate limits', () => {
  expect(problem(starter)).toBe('');
  expect(problem([1])).toContain('持有');
  for (const c of cards) s.held[c.id] = 3;
  expect(problem([0, 0, 0])).toContain('相同');
  expect(problem([270, 271, 272])).toContain('SSR');
  expect(problem([180, 181, 182, 183])).toContain('合計');
  expect(
    problem(
      cards
        .filter((c) => c.moves.length === 2)
        .slice(0, 3)
        .map((c) => c.id),
    ),
  ).toContain('雙屬性');
  expect(problem([360, 361, 362])).toContain('迷因');
});

it('resolves rock, scissors and paper cyclically', () => {
  for (let m = 0; m < 3; m++) {
    expect(outcome(m, m)).toBe(0);
    expect(outcome(m, (m + 1) % 3)).toBe(1);
    expect(outcome(m, (m + 2) % 3)).toBe(-1);
  }
});
it.each([0, 1, 2])(
  'locks opponent %i before selection and settles once',
  (bot) => {
    s.opponent = bot;
    start();
    const b = s.battle!;
    expect(b.me.hand).toHaveLength(5);
    expect(draw(false)).toEqual([]);
    while (!b.done) {
      const card = b.me.hand[0],
        move = cards[card.id].moves[0],
        locked = b.plan.m;
      play(card.i, move);
      expect(b.log.at(-1)?.n).toBe(locked);
      expect(b.cpu.hand.length).toBe(b.me.hand.length);
      expect(b.log.length).toBeLessThanOrEqual(10);
      b.reveal = false;
    }
    settle(b);
    expect(s.quests[1]).toBe(1);
    expect(s.fish).toBe(b.me.wins > b.cpu.wins ? 1530 : 1500);
  },
);
it('refills only on ties until the deck is empty and keeps streaks on a draw', () => {
  start();
  const b = s.battle!;
  b.me = side(Array(10).fill(0));
  b.cpu = side(Array(10).fill(0));
  s.streak = 3;
  for (let i = 1; i <= 10; i++) {
    b.plan = { i: b.cpu.hand[0].i, m: 0 };
    play(b.me.hand[0].i, 0);
    expect(b.me.hand).toHaveLength(Math.min(5, 10 - i));
    b.reveal = false;
  }
  expect(b.done).toBe(true);
  expect(s.streak).toBe(3);
});

function playSkillRound(
  mine: number,
  theirs: number,
  rest = [0, 1, 2, 3, 4, 5, 6, 7, 8],
) {
  start();
  const b = s.battle!;
  function fixed(first: number) {
    const deck = [first, ...rest];
    const all = deck.map((id, i) => ({ id, i }));
    return {
      deck,
      hand: all.slice(0, 5),
      pile: all.slice(5),
      wins: 0,
      known: [],
    };
  }
  b.me = fixed(mine);
  b.cpu = fixed(theirs);
  b.plan = { i: 0, m: cards[theirs].moves[0] };
  play(0, cards[mine].moves[0]);
  return b.log[0];
}

it('retains the exact cards each side learned after current intelligence changes', () => {
  const round = playSkillRound(361, 360);
  const b = s.battle!;
  expect(b.me.known).toHaveLength(2);
  expect(b.cpu.known).toHaveLength(1);
  const ids = b.me.known.map((card) => card.id);
  b.me.known.length = 0;
  expect(round.mine).toEqual({ kind: 'seen', ids });
  expect(round.theirs).toEqual({
    kind: 'seen',
    ids: b.cpu.known.map((card) => card.id),
  });
});

it('shows both the defender and the blocked player without leaking cards', () => {
  const r = playSkillRound(360, 363);
  expect(r.mine).toEqual({ kind: 'blocked' });
  expect(r.theirs).toEqual({ kind: 'guard' });
  expect(s.battle!.me.known).toHaveLength(0);
});
it('identifies the replacement card when both sides use 拆信', () => {
  const r = playSkillRound(362, 362);
  expect(r.mine).toEqual({ kind: 'seen', ids: [4] });
  expect(r.theirs).toEqual(r.mine);
});
it('distinguishes empty decks from failed skill conditions', () => {
  expect(playSkillRound(362, 362, [0, 1, 2, 3]).mine).toEqual({
    kind: 'empty',
  });
});
it('shows unmet conditions without revealing a card', () => {
  expect(playSkillRound(361, 361).mine).toEqual({ kind: 'missed' });
});
it('does not claim a block against a normal card', () => {
  const r = playSkillRound(363, 0);
  expect(r.mine).toEqual({ kind: 'idle' });
  expect(r.theirs).toBe('');
});
