// Giliran Jemput: siapa menjemput warga rentan, dan kapan. Fungsi murni, diuji di jemput.test.mjs.
// Perkiraan waktu memakai createEta dari vision.mjs (satu pelacak per rumah, batas = tinggi lantai).
import { createEta } from "./vision.mjs";

export const CONFIG = {
  /** Tugas yang belum diambil disiarkan ulang setelah sekian detik. */
  claimTimeoutS: 20,
  /** Tugas yang sudah diambil tetapi belum dijemput dikembalikan setelah sekian detik (macet). */
  stuckS: 60,
  /** Sisa waktu (tenggat dikurangi lama jemput) di bawah ini: naik ke Tim SAR. */
  sarSlackS: 20,
  /** Sudah di titik kumpul tetapi belum dikonfirmasi petugas lebih dari ini: naik ke atas daftar. */
  yellowLimitS: 60,
  /** Kode titik kumpul berganti tiap sekian milidetik. */
  codeWindowMs: 60_000,
};

/** Status yang dianggap sedang ditangani penolong (maksimal satu per penolong). */
const ACTIVE = new Set(["claimed", "picked_up"]);
const OPEN = new Set(["waiting", "escalated_sar"]);

/** Warna tampilan per status. Merah tidak pernah dianggap aman. */
export function color(status) {
  if (status === "verified") return "green";
  if (status === "arrived") return "yellow";
  if (status === "refused" || status === "not_found") return "red";
  return "blue";
}

// ------------------------------------------------------------------ tenggat

/**
 * Tenggat per rumah. Mengembalikan fungsi (waktu ms, tinggi air cm) -> { [houseId]: deadlineAt ms | null }.
 * null berarti air belum terlihat naik (belum ada tenggat).
 */
export function createDeadlines(houses) {
  const trackers = Object.fromEntries(houses.map((h) => [h.id, createEta()]));
  return (time, water) =>
    Object.fromEntries(
      houses.map((h) => {
        const seconds = trackers[h.id](time, water, h.floorCm);
        if (water >= h.floorCm) return [h.id, time];
        return [h.id, seconds === null ? null : time + seconds * 1000];
      }),
    );
}

/** Detik tersisa sampai air mencapai lantai rumah; Infinity bila belum ada tenggat. */
export function secondsLeft(deadlineAt, now) {
  return deadlineAt == null ? Infinity : Math.max(0, (deadlineAt - now) / 1000);
}

/** Sisa waktu = tenggat dikurangi lama menjemput orang itu. Negatif berarti sudah terlambat. */
export function slack(person, deadlines, now) {
  const deadlineAt = deadlines[person.houseId];
  return deadlineAt == null ? Infinity : (deadlineAt - now) / 1000 - person.pickupSeconds;
}

// ------------------------------------------------------------------ prioritas

function group(task, now, cfg) {
  const staleYellow = task.status === "arrived" && now - task.arrivedAt > cfg.yellowLimitS * 1000;
  if (staleYellow || task.status === "refused" || task.status === "not_found") return 0;
  if (task.status === "arrived") return 2;
  if (task.status === "verified") return 3;
  return 1;
}

/**
 * Urutan prioritas. Kuning yang terlalu lama dan merah di atas; lalu sisa waktu tersempit;
 * seri: yang lebih sulit dipindahkan dulu. Yang sudah terverifikasi di bawah.
 */
export function rank(state, now, cfg = CONFIG) {
  return state.people
    .map((person) => {
      const task = state.tasks[person.id];
      return {
        person,
        task,
        slack: slack(person, state.deadlines, now),
        group: group(task, now, cfg),
        stale: task.status === "arrived" && now - task.arrivedAt > cfg.yellowLimitS * 1000,
      };
    })
    .sort((a, b) => a.group - b.group || a.slack - b.slack || b.person.difficulty - a.person.difficulty);
}

// ------------------------------------------------------------------ penolong

export function activeTask(state, helperId) {
  return state.people.find((p) => {
    const task = state.tasks[p.id];
    return task.helperId === helperId && ACTIVE.has(task.status);
  });
}

/** Penolong boleh menjemput bila rumahnya sendiri aman sampai tugas selesai dan ia sedang tidak bertugas. */
export function canHelp(state, helper, person, now) {
  const task = state.tasks[person.id];
  if (task.declined.includes(helper.id)) return false;
  if (activeTask(state, helper.id)) return false;
  if (!helper.houseId) return true;
  return secondsLeft(state.deadlines[helper.houseId], now) > person.pickupSeconds;
}

/** Tugas terbuka paling mendesak yang bisa diambil penolong ini. */
export function offerFor(state, helperId, now, cfg = CONFIG) {
  const helper = state.helpers.find((h) => h.id === helperId);
  if (!helper) return null;
  const found = rank(state, now, cfg).find(({ person, task }) => OPEN.has(task.status) && canHelp(state, helper, person, now));
  return found?.person ?? null;
}

// ------------------------------------------------------------------ kode

export const houseCode = (houseId) => `FP-HOUSE-${houseId}`;

function hash(text) {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h;
}

/** Kode titik kumpul: 6 karakter, berganti tiap jendela waktu. */
export function shelterCode(time, secret, cfg = CONFIG) {
  const window = Math.floor(time / cfg.codeWindowMs);
  return hash(`${secret}:${window}`).toString(36).toUpperCase().padStart(7, "0").slice(-6);
}

/** Kode sekarang atau satu jendela sebelumnya diterima (orang butuh waktu untuk memindai). */
export function checkShelterCode(code, time, secret, cfg = CONFIG) {
  const clean = String(code ?? "").trim().toUpperCase().replace(/^FP-SHELTER-/, "");
  return clean === shelterCode(time, secret, cfg) || clean === shelterCode(time - cfg.codeWindowMs, secret, cfg);
}

// ------------------------------------------------------------------ keadaan

function event(state, now, text, say) {
  const id = (state.events.at(-1)?.id ?? 0) + 1;
  return { ...state, events: [...state.events, { id, at: now, text, ...(say ? { say } : {}) }].slice(-40) };
}

const nameOf = (state, id) => state.helpers.find((h) => h.id === id)?.name ?? id;
const houseOf = (state, person) => state.houses.find((h) => h.id === person.houseId);

export function initialState(data, now) {
  return {
    houses: data.houses,
    people: data.people,
    helpers: data.helpers,
    deadlines: Object.fromEntries(data.houses.map((h) => [h.id, null])),
    water: null,
    tasks: Object.fromEntries(
      data.people.map((p) => [
        p.id,
        { status: "waiting", helperId: null, round: 1, broadcastAt: now, claimedAt: null, pickedAt: null, arrivedAt: null, verifiedAt: null, declined: [] },
      ]),
    ),
    events: [],
  };
}

function setTask(state, personId, patch) {
  return { ...state, tasks: { ...state.tasks, [personId]: { ...state.tasks[personId], ...patch } } };
}

function rebroadcast(state, person, now, reason) {
  const task = state.tasks[person.id];
  const declined = task.helperId && !task.declined.includes(task.helperId) ? [...task.declined, task.helperId] : task.declined;
  const next = setTask(state, person.id, {
    status: task.status === "escalated_sar" ? "escalated_sar" : "waiting",
    helperId: null,
    claimedAt: null,
    pickedAt: null,
    round: task.round + 1,
    broadcastAt: now,
    declined,
  });
  return event(next, now, `${reason}: ${person.name}, round ${task.round + 1}`);
}

/** Dipanggil berkala: perbarui tenggat, lalu siar ulang, kembalikan tugas macet, naikkan ke SAR. */
export function tick(state, now, water, deadlines, cfg = CONFIG) {
  let next = { ...state, water, deadlines };
  for (const person of next.people) {
    const task = next.tasks[person.id];
    if (OPEN.has(task.status) && now - task.broadcastAt >= cfg.claimTimeoutS * 1000) {
      next = rebroadcast(next, person, now, "Re-broadcast");
    } else if (task.status === "claimed" && now - task.claimedAt >= cfg.stuckS * 1000) {
      next = rebroadcast(next, person, now, `${nameOf(next, task.helperId)} is stuck, re-broadcast`);
    }
    if (next.tasks[person.id].status === "waiting" && slack(person, deadlines, now) <= cfg.sarSlackS) {
      next = setTask(next, person.id, { status: "escalated_sar" });
      const house = houseOf(next, person);
      next = event(next, now, `Escalated to SAR: ${person.name}, ${house.label}`, `Search and rescue, ${person.name}, ${house.label}.`);
    }
  }
  return next;
}

/**
 * Aksi pengguna. Melempar Error berisi pesan untuk layar bila tidak boleh.
 * action: { type, helperId?, personId, code? }, type: claim | drop | pickup | arrive | verify | refuse | not_found
 */
export function act(state, now, action, secret, cfg = CONFIG) {
  const person = state.people.find((p) => p.id === action.personId);
  if (!person) throw new Error("Unknown person.");
  const task = state.tasks[person.id];
  const house = houseOf(state, person);
  const helper = state.helpers.find((h) => h.id === action.helperId);
  const mine = helper && task.helperId === helper.id;

  switch (action.type) {
    case "claim": {
      if (!helper) throw new Error("Unknown helper.");
      if (!OPEN.has(task.status)) throw new Error(`${person.name} was already taken.`);
      if (!canHelp(state, helper, person, now)) throw new Error("You can't take this task now.");
      const next = setTask(state, person.id, { status: "claimed", helperId: helper.id, claimedAt: now });
      return event(next, now, `${helper.name} will pick up ${person.name}`, `${helper.name}, pick up ${house.label}.`);
    }
    case "drop": {
      if (!mine || !ACTIVE.has(task.status)) throw new Error("This task is not yours.");
      return rebroadcast(state, person, now, `${helper.name} can't continue, re-broadcast`);
    }
    case "pickup": {
      if (!mine || task.status !== "claimed") throw new Error("Claim the task first.");
      if (String(action.code ?? "").trim().toUpperCase() !== houseCode(house.id)) throw new Error(`Wrong code. Scan the sticker at ${house.label}.`);
      return event(setTask(state, person.id, { status: "picked_up", pickedAt: now }), now, `${helper.name} picked up ${person.name}`);
    }
    case "arrive": {
      if (!mine || task.status !== "picked_up") throw new Error("Pick up the person first.");
      if (!checkShelterCode(action.code, now, secret, cfg)) throw new Error("Wrong or expired shelter code. Scan again.");
      return event(setTask(state, person.id, { status: "arrived", arrivedAt: now }), now, `${person.name} reached the shelter, waiting for check`);
    }
    case "verify": {
      if (task.status !== "arrived") throw new Error(`${person.name} has not reached the shelter yet.`);
      return event(setTask(state, person.id, { status: "verified", verifiedAt: now }), now, `${person.name} is safe`, `${person.name} is safe.`);
    }
    case "refuse":
    case "not_found": {
      if (!mine || task.status !== "claimed") throw new Error("This task is not yours.");
      const status = action.type === "refuse" ? "refused" : "not_found";
      const text = status === "refused" ? `${person.name} refused to leave` : `${person.name} was not found`;
      return event(setTask(state, person.id, { status }), now, `${text}, ${house.label}`, `${text}. ${house.label} needs search and rescue.`);
    }
    default:
      throw new Error("Unknown action.");
  }
}

/** Data simulasi untuk demo maket. Tinggi lantai dalam cm dari dasar saluran. */
export const DEMO = {
  houses: [
    { id: "A", label: "House A", floorCm: 8 },
    { id: "B", label: "House B", floorCm: 11 },
    { id: "C", label: "House C", floorCm: 16 },
  ],
  people: [
    { id: "sumi", name: "Nenek Sumi", houseId: "A", needs: "Walks with a cane", difficulty: 2, pickupSeconds: 90 },
    { id: "rina", name: "Bu Rina", houseId: "B", needs: "Pregnant", difficulty: 1, pickupSeconds: 60 },
    { id: "dimas", name: "Dimas", houseId: "B", needs: "Toddler, 2 years old", difficulty: 1, pickupSeconds: 60 },
    { id: "darto", name: "Pak Darto", houseId: "C", needs: "Wheelchair, lives alone", difficulty: 3, pickupSeconds: 120 },
  ],
  helpers: [
    { id: "budi", name: "Budi", role: "Grandson of Nenek Sumi", houseId: "C" },
    { id: "sari", name: "Sari", role: "Linmas officer", houseId: null },
    { id: "rt", name: "Pak RT", role: "Head of RT", houseId: "C" },
  ],
};
