const { kmeans } = require("ml-kmeans");
const { getDistanceKm: getDistance } = require("../utils/geo");

function normalize(value, max) {
  if (!max || max <= 0) return 0;
  return Math.max(0, Math.min(value / max, 1));
}

function safeArray(value) {
  return Array.isArray(value) ? value : [];
}

function lowerArray(arr) {
  return safeArray(arr).map((item) => String(item).toLowerCase().trim());
}

function scheduleDays(schedule) {
  return safeArray(schedule)
    .map((s) => s?.day?.toLowerCase()?.slice(0, 3))
    .filter(Boolean);
}

function buildJobFeatures(job, worker, query = "") {
  const workerSkills = lowerArray(worker?.skills);
  const jobSkills = lowerArray(job?.skills);
  const q = String(query).toLowerCase().trim();

  const matchedSkills = jobSkills.filter((skill) =>
    workerSkills.includes(skill),
  );
  const exactSkillMatch =
    jobSkills.length > 0 ? matchedSkills.length / jobSkills.length : 0;

  const querySkillMatch = q
    ? jobSkills.some((skill) => skill.includes(q))
      ? 1
      : 0
    : 0;

  const jobDays = scheduleDays(job?.schedule);
  const matchedDays = jobDays.filter(
    (day) => worker?.availability?.[day] !== "-",
  );
  const scheduleMatch =
    jobDays.length > 0 ? matchedDays.length / jobDays.length : 0;

  let proximityMatch = 0;
  if (
    worker?.coordinates?.latitude != null &&
    worker?.coordinates?.longitude != null &&
    job?.coordinates?.latitude != null &&
    job?.coordinates?.longitude != null
  ) {
    const distance = getDistance(
      worker.coordinates.latitude,
      worker.coordinates.longitude,
      job.coordinates.latitude,
      job.coordinates.longitude,
    );
    proximityMatch = Math.max(0, 1 - distance / 20);
  }

  const payScore = normalize(job?.pay || 0, 5000);

  return {
    exactSkillMatch,
    querySkillMatch,
    scheduleMatch,
    proximityMatch,
    payScore,
  };
}

function buildWorkerFeatures(user, client, query = "") {
  const workerSkills = lowerArray(user?.skills);
  const q = String(query).toLowerCase().trim();

  const querySkillMatch = q
    ? workerSkills.some((skill) => skill.includes(q))
      ? 1
      : 0
    : 0;

  const exactSkillMatch =
    client?.skills?.length > 0
      ? workerSkills.filter((skill) =>
          lowerArray(client.skills).includes(skill),
        ).length / lowerArray(client.skills).length
      : 0;

  const availableDays =
    ["mon", "tue", "wed", "thu", "fri", "sat", "sun"].filter(
      (day) => user?.availability?.[day] && user.availability[day] !== "-",
    ).length / 7;

  let proximityMatch = 0;
  if (
    client?.coordinates?.latitude != null &&
    client?.coordinates?.longitude != null &&
    user?.coordinates?.latitude != null &&
    user?.coordinates?.longitude != null
  ) {
    const distance = getDistance(
      client.coordinates.latitude,
      client.coordinates.longitude,
      user.coordinates.latitude,
      user.coordinates.longitude,
    );
    proximityMatch = Math.max(0, 1 - distance / 20);
  }

  const jobsDoneScore = normalize(user?.jobsDone || 0, 50);

  return {
    exactSkillMatch,
    querySkillMatch,
    scheduleMatch: availableDays,
    proximityMatch,
    payScore: jobsDoneScore,
  };
}

function featureObjectToVector(features) {
  return [
    features.exactSkillMatch,
    features.querySkillMatch,
    features.scheduleMatch,
    features.proximityMatch,
    features.payScore,
  ];
}

function computePriorityScore(features) {
  return (
    features.exactSkillMatch * 0.45 +
    features.querySkillMatch * 0.25 +
    features.scheduleMatch * 0.15 +
    features.proximityMatch * 0.1 +
    features.payScore * 0.05
  );
}

function clusterItems(items, featureBuilder, k = 3) {
  if (!Array.isArray(items) || items.length === 0) return [];

  const enriched = items.map((item) => {
    const features = featureBuilder(item);
    return {
      item,
      features,
      vector: featureObjectToVector(features),
      score: computePriorityScore(features),
      cluster: 0,
    };
  });

  if (enriched.length <= 2) {
    return enriched.sort((a, b) => b.score - a.score);
  }

  const clusterCount = Math.min(k, enriched.length);
  const data = enriched.map((entry) => entry.vector);
  const result = kmeans(data, clusterCount);

  return enriched
    .map((entry, index) => ({
      ...entry,
      cluster: result.clusters[index],
    }))
    .sort((a, b) => b.score - a.score);
}

// ---------------------------------------------------------------------------
// Weighted ranking (each search is scored out of 100 points)
//
// Every factor becomes a number from 0 to 1, then is multiplied by its weight.
// Factors marked "relative" are compared with the BEST result in the same
// search: the best one gets 1, the others get (their value / the best value).
// ---------------------------------------------------------------------------

// Searching a JOB (a worker is searching, jobs are the results)
const JOB_WEIGHTS = {
  query: 0.45, // search text matches the skills on the job post
  schedule: 0.25, // worker's profile availability fits the job's schedule days
  proximity: 0.15, // worker's location is close to the job's location
  hires: 0.1, // client's hires record (relative)
  pay: 0.05, // job's pay (relative)
};

// Searching a WORKER (a client is searching, workers are the results)
const WORKER_WEIGHTS = {
  query: 0.45, // search text matches the skills on the worker's profile
  jobsDone: 0.25, // worker's jobs done (relative)
  proximity: 0.15, // worker's location is close to the searching client
  completion: 0.1, // worker's jobs completion percentage (relative)
  rating: 0.05, // worker's rating (relative)
};

// Anyone farther than this gets 0 proximity points; at 0 km they get all 15.
const MAX_DISTANCE_KM = 20;

/** 1 when a skill equals the text or contains it (or the text contains the skill). */
function skillMatchesText(skills, text) {
  const q = String(text || "")
    .toLowerCase()
    .trim();
  if (!q) return 0;
  return lowerArray(skills).some((s) => s.includes(q) || q.includes(s)) ? 1 : 0;
}

function proximityScore(a, b) {
  if (
    a?.coordinates?.latitude == null ||
    a?.coordinates?.longitude == null ||
    b?.coordinates?.latitude == null ||
    b?.coordinates?.longitude == null
  ) {
    return 0;
  }
  const km = getDistance(
    a.coordinates.latitude,
    a.coordinates.longitude,
    b.coordinates.latitude,
    b.coordinates.longitude,
  );
  return Math.max(0, 1 - km / MAX_DISTANCE_KM);
}

/** value / best value across the list. Nobody has any -> everyone gets 0. */
function relativeTo(values) {
  const best = Math.max(0, ...values);
  return values.map((v) => (best > 0 ? Math.max(0, v) / best : 0));
}

function toNumber(value) {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
}

/** Turns per-factor 0..1 values + weights into a score, points and a cluster. */
function finishRanking(rows, weights, keys, k = 3) {
  const entries = rows.map(({ item, parts }) => {
    const breakdown = {};
    let score = 0;
    keys.forEach((key) => {
      breakdown[key] = Math.round(parts[key] * weights[key] * 1000) / 10; // points
      score += parts[key] * weights[key];
    });
    return {
      item,
      features: parts,
      vector: keys.map((key) => parts[key]),
      score,
      matchPercent: Math.round(score * 1000) / 10,
      breakdown,
      cluster: 0,
    };
  });

  if (entries.length > 2) {
    try {
      const result = kmeans(
        entries.map((e) => e.vector),
        Math.min(k, entries.length),
      );
      entries.forEach((e, i) => {
        e.cluster = result.clusters[i];
      });
    } catch {
      // identical vectors can't be clustered - leave everyone in cluster 0
    }
  }

  return entries.sort((a, b) => b.score - a.score);
}

/**
 * A worker searching for JOBS.
 * With no query (the "suggested" list) the worker's own skills are used as
 * the search text, so the Query factor still means something.
 */
function rankJobsForWorker(jobs, worker, query = "") {
  const keys = ["query", "schedule", "proximity", "hires", "pay"];
  const q = String(query).trim();

  const base = jobs.map((job) => {
    let queryScore;
    if (q) {
      queryScore = skillMatchesText(job?.skills, q);
    } else {
      const jobSkills = lowerArray(job?.skills);
      const mine = lowerArray(worker?.skills);
      queryScore =
        jobSkills.length > 0
          ? jobSkills.filter((s) => mine.includes(s)).length / jobSkills.length
          : 0;
    }

    const days = scheduleDays(job?.schedule);
    const free = days.filter((d) => {
      const v = worker?.availability?.[d];
      return v && v !== "-";
    });
    const scheduleScore = days.length > 0 ? free.length / days.length : 0;

    return {
      query: queryScore,
      schedule: scheduleScore,
      proximity: proximityScore(worker, job),
      hires: toNumber(job?.postedBy?.hires),
      pay: toNumber(job?.pay),
    };
  });

  const hires = relativeTo(base.map((b) => b.hires));
  const pay = relativeTo(base.map((b) => b.pay));

  const rows = jobs.map((item, i) => ({
    item,
    parts: { ...base[i], hires: hires[i], pay: pay[i] },
  }));
  return finishRanking(rows, JOB_WEIGHTS, keys);
}

/** A client searching for WORKERS. */
function rankWorkersForClient(workers, client, query = "") {
  const keys = ["query", "jobsDone", "proximity", "completion", "rating"];

  const base = workers.map((w) => ({
    query: skillMatchesText(w?.skills, query),
    proximity: proximityScore(client, w),
    jobsDone: toNumber(w?.jobsDone),
    completion: toNumber(w?.jobCompletion),
    rating: toNumber(w?.workerRating),
  }));

  const jobsDone = relativeTo(base.map((b) => b.jobsDone));
  const completion = relativeTo(base.map((b) => b.completion));
  const rating = relativeTo(base.map((b) => b.rating));

  const rows = workers.map((item, i) => ({
    item,
    parts: {
      ...base[i],
      jobsDone: jobsDone[i],
      completion: completion[i],
      rating: rating[i],
    },
  }));
  return finishRanking(rows, WORKER_WEIGHTS, keys);
}

function filterJobsBySkill(jobs, query = "") {
  const q = String(query).toLowerCase().trim();
  if (!q) return jobs;

  return jobs.filter((job) => {
    const skillMatch = lowerArray(job?.skills).some((skill) =>
      skill.includes(q),
    );
    const textMatch =
      String(job?.title || "")
        .toLowerCase()
        .includes(q) ||
      String(job?.description || "")
        .toLowerCase()
        .includes(q);
    return skillMatch || textMatch;
  });
}

function filterWorkersBySkill(workers, query = "") {
  const q = String(query).toLowerCase().trim();
  if (!q) return workers;

  return workers.filter((worker) => {
    const skillMatch = lowerArray(worker?.skills).some((skill) =>
      skill.includes(q),
    );
    const nameMatch = String(worker?.name || "")
      .toLowerCase()
      .includes(q);
    return skillMatch || nameMatch;
  });
}

function buildWorkerPostFeatures(post, client, query = "") {
  const clientSkills = lowerArray(client?.skills);
  const postSkills = lowerArray(post?.skills);
  const q = String(query).toLowerCase().trim();

  const matchedSkills = postSkills.filter((skill) =>
    clientSkills.includes(skill),
  );
  const exactSkillMatch =
    postSkills.length > 0 ? matchedSkills.length / postSkills.length : 0;

  const querySkillMatch = q
    ? postSkills.some((skill) => skill.includes(q))
      ? 1
      : 0
    : 0;

  const postDays = scheduleDays(post?.schedule);
  const matchedDays = postDays.filter(
    (day) => client?.availability?.[day] !== "-",
  );
  const scheduleMatch =
    postDays.length > 0 ? matchedDays.length / postDays.length : 0;

  let proximityMatch = 0;
  if (
    client?.coordinates?.latitude != null &&
    client?.coordinates?.longitude != null &&
    post?.coordinates?.latitude != null &&
    post?.coordinates?.longitude != null
  ) {
    const distance = getDistance(
      client.coordinates.latitude,
      client.coordinates.longitude,
      post.coordinates.latitude,
      post.coordinates.longitude,
    );
    proximityMatch = Math.max(0, 1 - distance / 20);
  }

  const payScore = normalize(post?.pay || 0, 5000);

  return {
    exactSkillMatch,
    querySkillMatch,
    scheduleMatch,
    proximityMatch,
    payScore,
  };
}

module.exports = {
  rankJobsForWorker,
  rankWorkersForClient,
  JOB_WEIGHTS,
  WORKER_WEIGHTS,
  MAX_DISTANCE_KM,
  buildJobFeatures,
  buildWorkerFeatures,
  buildWorkerPostFeatures,
  computePriorityScore,
  clusterItems,
  filterJobsBySkill,
  filterWorkersBySkill,
};
