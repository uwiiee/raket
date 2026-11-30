const WorkerPost = require("../models/WorkerPost");
const User = require("../models/User");
const Activity = require("../models/Activity");
const Conversation = require("../models/Conversation");
const {
  rankWorkersForClient,
  rankWorkerPostsForClient,
  filterJobsBySkill,
  filterWorkersBySkill,
} = require("../services/matching.service");
const {
  refreshWorkerStats,
  refreshClientStats,
} = require("../services/stats.service");

async function createWorkerPost(req, res) {
  const { description, skills, location, schedule, pay, notes, coordinates } =
    req.body;
  try {
    const post = new WorkerPost({
      description,
      skills,
      location,
      schedule,
      pay,
      notes,
      coordinates,
      postedBy: req.user.userId,
    });
    await post.save();
    await Activity.create({
      user: req.user.userId,
      type: "posted_worker",
      workerPostRef: post._id,
    });

    res.status(201).json({ message: "Worker post created!", post });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

async function getSuggestedWorkerPosts(req, res) {
  try {
    const client = await User.findById(req.user.userId);
    // The poster's performance records are needed to score each post.
    const posts = await WorkerPost.find({ status: "open" }).populate(
      "postedBy",
      "name location coordinates jobsDone jobCompletion workerRating",
    );

    const ranked = rankWorkerPostsForClient(posts, client);

    res.json(
      ranked.map((entry) => ({
        ...entry.item.toObject(),
        postType: "workerPost",
        cluster: entry.cluster,
        score: entry.score,
        matchPercent: entry.matchPercent,
        scoreBreakdown: entry.breakdown,
      })),
    );
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

async function searchWorkerPosts(req, res) {
  const { query = "" } = req.query;
  try {
    const client = await User.findById(req.user.userId);
    const posts = await WorkerPost.find({ status: "open" }).populate(
      "postedBy",
      "name location coordinates jobsDone jobCompletion workerRating",
    );

    const filtered = filterJobsBySkill(posts, query);
    const ranked = rankWorkerPostsForClient(filtered, client, query);

    res.json(
      ranked.map((entry) => ({
        ...entry.item.toObject(),
        postType: "workerPost",
        cluster: entry.cluster,
        score: entry.score,
        matchPercent: entry.matchPercent,
        scoreBreakdown: entry.breakdown,
      })),
    );
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

async function listOpenWorkerPosts(req, res) {
  try {
    const posts = await WorkerPost.find({ status: "open" })
      .populate("postedBy", "name location jobsDone")
      .sort({ createdAt: -1 });
    res.json(posts);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

async function getWorkerPostById(req, res) {
  try {
    const post = await WorkerPost.findById(req.params.id).populate(
      "postedBy",
      "name location jobsDone",
    );
    if (!post) return res.status(404).json({ error: "Worker post not found" });
    res.json(post);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

/**
 * Mirrors updateJobStatus, with roles reversed: the post's postedBy IS the worker here
 * (they advertised their availability); the other conversation participant is the client
 * who hired them.
 */
async function updateWorkerPostStatus(req, res) {
  const { status, satisfaction } = req.body;
  try {
    const post = await WorkerPost.findById(req.params.id);
    if (!post) return res.status(404).json({ error: "Worker post not found" });

    // Roles are mirrored here: the post's author is the WORKER; the other
    // conversation participant is the CLIENT who negotiated to hire them.
    const workerId = post.postedBy;
    const conv = await Conversation.findOne({ workerPostRef: post._id });
    const clientId = conv?.participants.find(
      (p) => p.toString() !== workerId.toString(),
    );
    const actorIsWorker = req.user.userId === workerId.toString();

    if (status === "taken") {
      post.status = "taken";
      await post.save();
      if (clientId) {
        await Activity.create({
          user: clientId,
          type: "hired",
          workerPostRef: post._id,
        });
      }
    } else if (status === "completed") {
      if (!["taken", "completed", "not_completed"].includes(post.status)) {
        return res
          .status(400)
          .json({ error: "This deal hasn't been accepted yet." });
      }

      if (post.status === "taken") {
        post.status = "completed";
        await post.save();
      }

      // Each side's Satisfied / Unsatisfied rates the OTHER side's record.
      const outcome =
        satisfaction === "unsatisfied" ? "unsatisfied" : "satisfied";
      if (!actorIsWorker) {
        await Activity.findOneAndUpdate(
          { user: workerId, type: "posted_worker", workerPostRef: post._id },
          { outcome },
        );
        await refreshWorkerStats(workerId);
      } else if (clientId) {
        await Activity.findOneAndUpdate(
          { user: clientId, type: "hired", workerPostRef: post._id },
          { outcome },
        );
        await refreshClientStats(clientId);
      }
    } else if (status === "open") {
      if (post.status !== "taken") return res.json(post);
      post.status = "open";
      await post.save();
      if (clientId) {
        await Activity.deleteOne({
          user: clientId,
          type: "hired",
          workerPostRef: post._id,
        });
      }
    } else {
      post.status = status;
      await post.save();
    }

    res.json(post);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

/** A client searching for workers directly (not worker posts). */
async function searchWorkers(req, res) {
  const { query = "" } = req.query;
  try {
    const client = await User.findById(req.user.userId);
    const workers = await User.find({ _id: { $ne: req.user.userId } }).select(
      "-password",
    );

    const filtered = filterWorkersBySkill(workers, query);
    const ranked = rankWorkersForClient(filtered, client, query);

    res.json(
      ranked.map((entry) => ({
        ...entry.item.toObject(),
        cluster: entry.cluster,
        score: entry.score,
        matchPercent: entry.matchPercent,
        scoreBreakdown: entry.breakdown,
      })),
    );
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

module.exports = {
  createWorkerPost,
  getSuggestedWorkerPosts,
  searchWorkerPosts,
  listOpenWorkerPosts,
  getWorkerPostById,
  updateWorkerPostStatus,
  searchWorkers,
};
