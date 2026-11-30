// Scenario-based test of Raket's matching engine (Chapter V, Tables 10 and 11).
//
// Run from the backend folder:   node tests/matching.scenarios.js
//
// Every scenario:
//   1. builds test data prepared in this file,
//   2. runs the REAL matching code (the same filter + rank calls the controllers make),
//   3. checks the order against an expected order worked out by hand beforehand,
//   4. checks every score against an independent recalculation written in this file,
//   5. repeats the run 30 times to see whether the order and the K-means clusters stay the same.

const {
  rankJobsForWorker,
  rankWorkersForClient,
  rankWorkerPostsForClient,
  filterJobsBySkill,
  filterWorkersBySkill,
} = require("../src/services/matching.service");

const RUNS = 30;

// ---------- test data helpers ----------
const HOME = { latitude: 10.8, longitude: 122.97 }; // Silay City area
const KM_PER_DEGREE = 111.195;
const at = (km) => ({
  latitude: HOME.latitude + km / KM_PER_DEGREE,
  longitude: HOME.longitude,
});

const WORKER = {
  skills: ["plumbing"],
  availability: {
    mon: "8-5",
    tue: "8-5",
    wed: "8-5",
    thu: "-",
    fri: "-",
    sat: "-",
    sun: "-",
  },
  coordinates: HOME,
};
const CLIENT = { skills: ["cook"], coordinates: HOME };

const job = (id, o = {}) => ({
  _id: id,
  title: o.title || "",
  description: o.description || "general help",
  skills: o.skills || ["plumbing"],
  schedule: (o.days || ["Monday"]).map((day) => ({ day, shift: "AM" })),
  coordinates: at(o.km ?? 1),
  postedBy: { hires: o.hires ?? 10 },
  pay: o.pay ?? 1000,
});

const worker = (id, o = {}) => ({
  _id: id,
  name: id,
  skills: o.skills || ["cook"],
  jobsDone: o.done ?? 10,
  jobCompletion: o.comp ?? 100,
  workerRating: o.rating ?? 5,
  coordinates: at(o.km ?? 1),
});

const post = (id, o = {}) => ({
  _id: id,
  description: "available",
  skills: o.skills || ["cook"],
  coordinates: at(o.km ?? 1),
  postedBy: {
    jobsDone: o.done ?? 10,
    jobCompletion: o.comp ?? 100,
    workerRating: o.rating ?? 5,
  },
});

// ---------- independent recalculation (does NOT call the engine) ----------
function haversineKm(a, b) {
  const R = 6371,
    rad = (d) => (d * Math.PI) / 180;
  const dLat = rad(b.latitude - a.latitude),
    dLon = rad(b.longitude - a.longitude);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(rad(a.latitude)) *
      Math.cos(rad(b.latitude)) *
      Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}
const prox = (a, b) => Math.max(0, 1 - haversineKm(a, b) / 20);
const matchesText = (skills, q) =>
  q
    ? skills.some(
        (s) => s.toLowerCase().includes(q) || q.includes(s.toLowerCase()),
      )
      ? 1
      : 0
    : 0;
const rel = (v, all) => (Math.max(...all) > 0 ? v / Math.max(...all) : 0);
const DAY = {
  monday: "mon",
  tuesday: "tue",
  wednesday: "wed",
  thursday: "thu",
  friday: "fri",
  saturday: "sat",
  sunday: "sun",
};

function expectedJobScore(j, w, q, all) {
  const days = j.schedule.map((s) => DAY[s.day.toLowerCase()]);
  const free = days.filter(
    (d) => w.availability[d] && w.availability[d] !== "-",
  ).length;
  const queryPart = q
    ? matchesText(j.skills, q)
    : j.skills.filter((s) => w.skills.includes(s)).length / j.skills.length;
  return (
    0.45 * queryPart +
    0.25 * (free / days.length) +
    0.15 * prox(w.coordinates, j.coordinates) +
    0.1 *
      rel(
        j.postedBy.hires,
        all.map((x) => x.postedBy.hires),
      ) +
    0.05 *
      rel(
        j.pay,
        all.map((x) => x.pay),
      )
  );
}
function expectedWorkerScore(u, c, q, all) {
  return (
    0.45 * matchesText(u.skills, q) +
    0.25 *
      rel(
        u.jobsDone,
        all.map((x) => x.jobsDone),
      ) +
    0.15 * prox(c.coordinates, u.coordinates) +
    0.1 *
      rel(
        u.jobCompletion,
        all.map((x) => x.jobCompletion),
      ) +
    0.05 *
      rel(
        u.workerRating,
        all.map((x) => x.workerRating),
      )
  );
}
function expectedPostScore(p, c, q, all) {
  const queryPart = q
    ? matchesText(p.skills, q)
    : p.skills.filter((s) => c.skills.includes(s)).length / p.skills.length;
  const g = (x) => x.postedBy;
  return (
    0.45 * queryPart +
    0.25 *
      rel(
        g(p).jobsDone,
        all.map((x) => g(x).jobsDone),
      ) +
    0.15 * prox(c.coordinates, p.coordinates) +
    0.1 *
      rel(
        g(p).jobCompletion,
        all.map((x) => g(x).jobCompletion),
      ) +
    0.05 *
      rel(
        g(p).workerRating,
        all.map((x) => g(x).workerRating),
      )
  );
}

// ---------- scenarios ----------
const jobRun = (items, q) => () =>
  rankJobsForWorker(filterJobsBySkill(items, q), WORKER, q);
const workerRun = (items, q) => () =>
  rankWorkersForClient(filterWorkersBySkill(items, q), CLIENT, q);
const postRun = (items, q) => () => rankWorkerPostsForClient(items, CLIENT, q);

const S = [];
const add = (name, tested, kind, items, q, expected) =>
  S.push({ name, tested, kind, items, q, expected });

add(
  "Query match decides the order",
  'Query "plumbing". A job with the skill ranks above jobs that only mention it in the description; a job without it is filtered out.',
  "job",
  [
    job("A", { skills: ["plumbing"] }),
    job("B", { skills: ["pipe fitting"], description: "plumbing repair" }),
    job("C", {
      skills: ["pipe fitting"],
      description: "plumbing repair",
      pay: 500,
    }),
    job("D", { skills: ["cooking"], description: "kitchen" }),
  ],
  "plumbing",
  ["A", "B", "C"],
);
add(
  "Schedule decides the order",
  "Jobs whose days are all, two-thirds, half, or none available to the worker. More available days ranks first.",
  "job",
  [
    job("S3", { days: ["Thursday", "Friday"] }),
    job("S1", { days: ["Monday", "Tuesday", "Wednesday"] }),
    job("S4", { days: ["Monday", "Thursday"] }),
    job("S2", { days: ["Monday", "Tuesday", "Thursday"] }),
  ],
  "plumbing",
  ["S1", "S2", "S4", "S3"],
);
add(
  "Proximity decides the order (job search)",
  "Jobs 1, 8, 15, and 25 km away. The nearest ranks first; at 25 km the proximity score is zero.",
  "job",
  [
    job("P3", { km: 15 }),
    job("P4", { km: 25 }),
    job("P1", { km: 1 }),
    job("P2", { km: 8 }),
  ],
  "plumbing",
  ["P1", "P2", "P3", "P4"],
);
add(
  "Client hires record decides the order",
  "Clients with 100, 50, 10, and 0 hires. The highest hires record ranks first.",
  "job",
  [
    job("H3", { hires: 10 }),
    job("H1", { hires: 100 }),
    job("H4", { hires: 0 }),
    job("H2", { hires: 50 }),
  ],
  "plumbing",
  ["H1", "H2", "H3", "H4"],
);
add(
  "Pay decides the order",
  "Jobs paying 4,500, 2,500, 1,000, and 200 pesos. The highest pay ranks first.",
  "job",
  [
    job("Y3", { pay: 1000 }),
    job("Y1", { pay: 4500 }),
    job("Y4", { pay: 200 }),
    job("Y2", { pay: 2500 }),
  ],
  "plumbing",
  ["Y1", "Y2", "Y3", "Y4"],
);
add(
  "Weights: query and schedule beat the other three",
  "A job with a query match and a full schedule but far, no hires, and no pay (70) against one that has only the other three (30) and one with a query match alone (45).",
  "job",
  [
    job("Y", {
      skills: ["cooking"],
      description: "plumbing help",
      days: ["Thursday"],
      km: 0,
      hires: 100,
      pay: 5000,
    }),
    job("X", {
      skills: ["plumbing"],
      days: ["Monday"],
      km: 25,
      hires: 0,
      pay: 0,
    }),
    job("Z", {
      skills: ["plumbing"],
      days: ["Thursday"],
      km: 25,
      hires: 0,
      pay: 0,
    }),
  ],
  "plumbing",
  ["X", "Z", "Y"],
);
add(
  "Worker search (query = cook): filter, then rank",
  'Worker search with keyword "cook". A non-matching worker is filtered out; the rest rank by jobs done.',
  "worker",
  [
    worker("W3", { done: 10 }),
    worker("W4", { skills: ["driver"], done: 500 }),
    worker("W1", { done: 100 }),
    worker("W2", { skills: ["cooking assistant"], done: 40 }),
  ],
  "cook",
  ["W1", "W2", "W3"],
);
add(
  "Jobs done decides the order",
  "Workers with 100, 50, 20, and 0 jobs done. The highest ranks first.",
  "worker",
  [
    worker("D3", { done: 20 }),
    worker("D1", { done: 100 }),
    worker("D4", { done: 0 }),
    worker("D2", { done: 50 }),
  ],
  "cook",
  ["D1", "D2", "D3", "D4"],
);
add(
  "Proximity decides the order (worker search)",
  "Workers 1, 8, 15, and 25 km from the client. The nearest ranks first.",
  "worker",
  [
    worker("L3", { km: 15 }),
    worker("L1", { km: 1 }),
    worker("L4", { km: 25 }),
    worker("L2", { km: 8 }),
  ],
  "cook",
  ["L1", "L2", "L3", "L4"],
);
add(
  "Jobs completion percentage decides the order",
  "Workers with 100%, 80%, 50%, and 0% completion. The highest ranks first.",
  "worker",
  [
    worker("C2", { comp: 80 }),
    worker("C4", { comp: 0 }),
    worker("C1", { comp: 100 }),
    worker("C3", { comp: 50 }),
  ],
  "cook",
  ["C1", "C2", "C3", "C4"],
);
add(
  "Rating decides the order",
  "Workers rated 5, 4, 2.5, and 0. The highest rating ranks first.",
  "worker",
  [
    worker("R3", { rating: 2.5 }),
    worker("R1", { rating: 5 }),
    worker("R4", { rating: 0 }),
    worker("R2", { rating: 4 }),
  ],
  "cook",
  ["R1", "R2", "R3", "R4"],
);
add(
  "Worker-post list (client side)",
  "Suggested worker posts, no query. The post with the client's skill, best record, and nearest location ranks first.",
  "post",
  [
    post("P3", { skills: ["baking"], done: 100, comp: 100, rating: 5, km: 1 }),
    post("P1", { skills: ["cook"], done: 100, comp: 100, rating: 5, km: 1 }),
    post("P2", { skills: ["cook"], done: 50, comp: 90, rating: 4, km: 5 }),
  ],
  "",
  ["P1", "P2", "P3"],
);
add(
  "Only 2 results (clustering is skipped)",
  "Only two results. Clustering is skipped and the results are sorted by score.",
  "job",
  [job("O2", { pay: 500 }), job("O1", { pay: 3000 })],
  "plumbing",
  ["O1", "O2"],
);
add(
  "Two identical jobs (tie)",
  "Two identical jobs and one lower-paying job. Equal scores keep their original order.",
  "job",
  [job("T1"), job("T2"), job("T3", { pay: 400 })],
  "plumbing",
  ["T1", "T2", "T3"],
);

// ---------- run ----------
const expectedFor = {
  job: expectedJobScore,
  worker: expectedWorkerScore,
  post: expectedPostScore,
};
const baseOf = { job: WORKER, worker: CLIENT, post: CLIENT };
const runner = { job: jobRun, worker: workerRun, post: postRun };
const results = [];

S.forEach((sc, i) => {
  const ranked = runner[sc.kind](sc.items, sc.q)();
  const ids = ranked.map((r) => r.item._id);
  const orderOk = JSON.stringify(ids) === JSON.stringify(sc.expected);
  const pool = filterPool(sc);
  const scoresOk = ranked.every(
    (r) =>
      Math.abs(
        r.score - expectedFor[sc.kind](r.item, baseOf[sc.kind], sc.q, pool),
      ) < 1e-9,
  );

  let orderRuns = 0;
  const numberings = new Set(),
    groupings = new Set();
  for (let n = 0; n < RUNS; n++) {
    const r = runner[sc.kind](sc.items, sc.q)();
    if (
      JSON.stringify(r.map((x) => x.item._id)) === JSON.stringify(sc.expected)
    )
      orderRuns++;
    const byId = [...r].sort((a, b) =>
      String(a.item._id).localeCompare(String(b.item._id)),
    );
    numberings.add(byId.map((x) => x.cluster).join(","));
    const seen = new Map();
    groupings.add(
      byId
        .map((x) => {
          if (!seen.has(x.cluster)) seen.set(x.cluster, seen.size);
          return seen.get(x.cluster);
        })
        .join(","),
    );
  }
  results.push({
    no: i + 1,
    name: sc.name,
    tested: sc.tested,
    ids,
    expected: sc.expected,
    correct: orderOk && scoresOk,
    orderOk,
    scoresOk,
    orderRuns,
    numberings: numberings.size,
    groupings: groupings.size,
    points: ranked.map((r) => ({
      id: r.item._id,
      percent: r.matchPercent,
      breakdown: r.breakdown,
    })),
  });
});

// the items that reach ranking = the items left after the keyword filter
function filterPool(sc) {
  if (sc.kind === "job") return filterJobsBySkill(sc.items, sc.q);
  if (sc.kind === "worker") return filterWorkersBySkill(sc.items, sc.q);
  return sc.items;
}

// ---------- report ----------
console.log("\nTABLE 10 - correct ranking");
results.forEach((r) =>
  console.log(
    String(r.no).padStart(2),
    r.correct ? "Correct  " : "WRONG    ",
    r.name,
    "| got:",
    r.ids.join(">"),
    "| expected:",
    r.expected.join(">"),
    r.scoresOk ? "" : "| SCORE MISMATCH",
  ),
);
const correct = results.filter((r) => r.correct).length;
console.log(
  `Correct ranking rate: ${correct} of ${results.length} = ${((correct / results.length) * 100).toFixed(2)}%`,
);

console.log(`\nTABLE 11 - stability over ${RUNS} runs`);
results.forEach((r) =>
  console.log(
    String(r.no).padStart(2),
    `${r.orderRuns} of ${RUNS}`.padEnd(9),
    "numberings:",
    r.numberings,
    " groupings:",
    r.groupings,
    "|",
    r.name,
  ),
);
console.log(
  `All scenarios: ${results.reduce((a, r) => a + r.orderRuns, 0)} of ${results.length * RUNS} runs with the expected order`,
);

require("fs").writeFileSync(
  __dirname + "/matching.scenarios.result.json",
  JSON.stringify(results, null, 2),
);
process.exit(correct === results.length ? 0 : 1);
