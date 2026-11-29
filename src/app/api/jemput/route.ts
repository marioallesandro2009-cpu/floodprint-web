// Giliran Jemput untuk demo: keadaan hanya di memori server ini, tidak menulis ke Firestore.
// GET  /api/jemput                 -> keadaan lengkap untuk ketiga tampilan
// POST /api/jemput {type, ...}     -> aksi: start | reset | claim | drop | pickup | arrive | verify | refuse | not_found
import { CONFIG, DEMO, act, createDeadlines, houseCode, initialState, offerFor, rank, secondsLeft, shelterCode, tick } from "@/lib/jemput.mjs";

export const dynamic = "force-dynamic";

/** Simulasi air di maket: naik dengan laju tetap sejak tombol Start ditekan. */
const START_WATER_CM = 2;
const RISE_CM_PER_S = 0.04;
const MAX_WATER_CM = 18;

type State = ReturnType<typeof initialState>;
type Person = (typeof DEMO.people)[number];
type Helper = (typeof DEMO.helpers)[number];
interface Task {
  status: string;
  helperId: string | null;
  round: number;
  declined: string[];
}
interface Ranked {
  person: Person;
  task: Task;
  slack: number;
  stale: boolean;
}
interface Memory {
  state: State;
  deadlines: ReturnType<typeof createDeadlines>;
  startedAt: number | null;
  sampledAt: number;
  secret: string;
}

// Disimpan di globalThis agar tidak hilang saat kode dimuat ulang (mode dev).
const store = globalThis as typeof globalThis & { __jemput?: Memory };

function fresh(now: number): Memory {
  return {
    state: initialState(DEMO, now),
    deadlines: createDeadlines(DEMO.houses),
    startedAt: null,
    sampledAt: 0,
    secret: Math.random().toString(36).slice(2),
  };
}

function memory(now: number) {
  store.__jemput ??= fresh(now);
  const m = store.__jemput;
  if (m.startedAt !== null && now - m.sampledAt >= 900) {
    m.sampledAt = now;
    const water = Math.min(MAX_WATER_CM, START_WATER_CM + (RISE_CM_PER_S * (now - m.startedAt)) / 1000);
    m.state = tick(m.state, now, water, m.deadlines(now, water));
  }
  return m;
}

function snapshot(m: Memory, now: number) {
  const { state } = m;
  const order = rank(state, now) as Ranked[];
  const sar = order.filter(({ task }) => ["escalated_sar", "refused", "not_found"].includes(task.status));
  return {
    now,
    running: m.startedAt !== null,
    water: state.water,
    shelterCode: shelterCode(now, m.secret),
    codeChangesIn: Math.ceil((CONFIG.codeWindowMs - (now % CONFIG.codeWindowMs)) / 1000),
    houses: state.houses.map((h: (typeof DEMO.houses)[number]) => ({ ...h, secondsLeft: secondsLeft(state.deadlines[h.id], now), code: houseCode(h.id) })),
    queue: order.map(({ person, task, slack, stale }) => ({
      ...person,
      ...task,
      slack: Number.isFinite(slack) ? Math.round(slack) : null,
      stale,
      helperName: state.helpers.find((h: Helper) => h.id === task.helperId)?.name ?? null,
    })),
    sar: sar.map(({ person }) => person.id),
    helpers: state.helpers.map((h: Helper) => ({
      ...h,
      // Tugas baru disiarkan setelah simulasi dimulai.
      offer: m.startedAt !== null ? (offerFor(state, h.id, now)?.id ?? null) : null,
    })),
    events: state.events,
  };
}

const clean = (m: Memory, now: number) => Response.json(snapshot(m, now), { headers: { "Cache-Control": "no-store" } });

export async function GET() {
  const now = Date.now();
  return clean(memory(now), now);
}

export async function POST(request: Request) {
  const now = Date.now();
  const action = (await request.json().catch(() => ({}))) as { type?: string; helperId?: string; personId?: string; code?: string };
  let m = memory(now);

  if (action.type === "reset") {
    store.__jemput = m = fresh(now);
    return clean(m, now);
  }
  if (action.type === "start") {
    const secret = m.secret;
    store.__jemput = m = { ...fresh(now), secret, startedAt: now, sampledAt: 0 };
    m = memory(now);
    return clean(m, now);
  }
  try {
    m.state = act(m.state, now, action, m.secret);
    return clean(m, now);
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : "Action failed." }, { status: 400 });
  }
}
