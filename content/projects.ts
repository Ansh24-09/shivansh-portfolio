// Copy and numbers for the site. Numbers were checked against each repo's README
// and results files on 2026-12-26. No phone number, at Shivansh's request.

// short replaces the label where five bars share a phone screen.
export type Bar = { label: string; short?: string; value: number; display: string; mine?: boolean };

export type Project = {
  slug: "predserve" | "fraud-scoring-gateway" | "sql-regression-detector" | "learned-cache-sim";
  name: string;
  title: string;
  summary: string;
  headline: { value: string; label: string };
  chart: { title: string; note: string; bars: Bar[] };
  stack: string[];
  repo: string;
  how: { title: string; body: string }[];
  results: { figure: string; body: string }[];
  lost: { title: string; body: string }[];
  limits: string;
};

export const projects: Project[] = [
  {
    slug: "predserve",
    name: "predserve",
    title: "An LLM server that runs the shortest answers first",
    summary:
      "An LLM inference engine that predicts how long each answer will be, then schedules the shortest first. It handles more traffic within the same latency target than vLLM's default order.",
    headline: {
      value: "+11%",
      label: "requests served with P99 time to first token under 2 s, vs vLLM's first-come-first-served default (simulated GPU)",
    },
    chart: {
      title: "Traffic served with P99 time to first token under 2 s",
      note: "Requests per second, higher is better. Llama-3-8B on a simulated A10G, 2,000 held-out requests per run, mean of 3 seeds.",
      bars: [
        { label: "First come, first served (vLLM default)", short: "First come first served", value: 4.91, display: "4.91" },
        { label: "Shortest first, prompt structure only", short: "Prompt structure only", value: 5.25, display: "5.25" },
        { label: "Shortest first, my predictor", short: "My predictor", value: 5.44, display: "5.44", mine: true },
        { label: "Shortest first, perfect knowledge", short: "Perfect knowledge", value: 5.62, display: "5.62" },
      ],
    },
    stack: ["Python", "NumPy", "LightGBM", "FastAPI"],
    repo: "https://github.com/Ansh24-09/predserve",
    how: [
      {
        title: "Predict the length",
        body: "A LightGBM model reads the prompt and estimates how long the answer will be, in about 2 ms on a CPU. It puts a pair of requests in the right order 70% of the time, which is enough for scheduling.",
      },
      {
        title: "Schedule the shortest first",
        body: "A continuous-batching scheduler modelled on vLLM V1 picks the shortest predicted job. When memory runs out, it evicts the request with the most predicted work left.",
      },
      {
        title: "Manage the memory",
        body: "A paged KV cache hands out blocks as requests grow. Requests that are evicted get recomputed later.",
      },
      {
        title: "Run it for real and in simulation",
        body: "The same scheduler drives a GPT-2 written in NumPy and a simulated Llama-3-8B. Tests check that the real engine produces exactly the same tokens as a slow reference with no cache.",
      },
    ],
    results: [
      {
        figure: "61%",
        body: "fewer preemptions at 5.4 requests per second (44 vs 114 per run) at equal throughput. Most of the gain comes from using memory better.",
      },
      {
        figure: "4.0 s to 2.4 s",
        body: "P99 time to first token on the real GPT-2 engine. This was one run at one load, so it confirms the direction and not the size of the gain.",
      },
      {
        figure: "+11% of +14%",
        body: "The predictor gets most of the gain that perfect knowledge of every answer's length would give.",
      },
    ],
    lost: [
      {
        title: "It loses when compute is the limit",
        body: "On a simulated A100 there is plenty of memory and nothing to save. Traffic served within the P99 target fell 3%.",
      },
      {
        title: "The usual starvation fixes backfired",
        body: "Giving waiting requests extra priority cost 3%. A hard timeout cost 10%, because near capacity it turns the policy back into first come, first served.",
      },
      {
        title: "Reserving memory was worse than evicting",
        body: "Holding cache for each predicted answer removed every preemption and still cost 15%.",
      },
    ],
    limits:
      "GPU speeds come from a model built on spec-sheet numbers, not a real GPU. Answer lengths replay ShareGPT responses.",
  },

  {
    slug: "fraud-scoring-gateway",
    name: "Fraud Gateway",
    title: "Payment fraud checks that keep working when the model fails",
    summary:
      "A payment authorization service that answers approve, review or decline within milliseconds. If its model is slow or down, it switches to rules, and it can watch payments without blocking any.",
    headline: {
      value: "5.9 ms",
      label: "P99 latency at 1,500 transactions per second, with 0 errors in 90,000 requests on one 4-vCPU machine",
    },
    chart: {
      title: "Fraud caught at the same false-positive rate",
      note: "Share of fraud caught at a 0.44% false-positive rate, higher is better. Synthetic data, last 8 days held out, 107,000 transactions.",
      bars: [
        { label: "Rules baseline", value: 38.9, display: "38.9%" },
        { label: "My LightGBM model", value: 86.7, display: "86.7%", mine: true },
      ],
    },
    stack: ["Python", "FastAPI", "Redis", "LightGBM", "ONNX", "PostgreSQL", "Docker"],
    repo: "https://github.com/Ansh24-09/fraud-scoring-gateway",
    how: [
      {
        title: "Check the hard rules",
        body: "Blocklists, sanctioned countries and an amount cap decline a payment before the model runs. The model can't override them.",
      },
      {
        title: "Build the features",
        body: "One atomic Redis call works out recent activity for the card and merchant. A test replays the same events through the training code and checks that every feature matches.",
      },
      {
        title: "Score the payment",
        body: "A LightGBM model runs through ONNX inside the service, with a 3 ms budget. If too many calls run over, the breaker opens and rules take over.",
      },
      {
        title: "Decide and record",
        body: "Thresholds set on validation data turn the score into a decision. An audit log is written to Postgres in batches, so it never slows a payment.",
      },
      {
        title: "Refuse overload early",
        body: "Each worker makes at most 16 decisions at a time and tells other callers to retry in a second. That replaced a queue where everyone waited.",
      },
      {
        title: "Watch before blocking",
        body: "In watch mode it approves everything and records what it would have decided. The production setup starts this way, behind HTTPS, with alerts and daily backups that get a restore test every week.",
      },
    ],
    results: [
      {
        figure: "0.90 vs 0.38",
        body: "PR-AUC for the model against the rules baseline, on synthetic data.",
      },
      {
        figure: "95% to 0.04%",
        body: "Traffic sent to the fallback after I changed the breaker to trip on failure rate instead of failure count. The first version kept tripping on harmless timeouts.",
      },
      {
        figure: "11 s to 1 s",
        body: "Worst answer time when flooded with 5,000 requests per second, after I made it refuse overload instead of queueing. It refused 23 to 45% of requests. Short runs on a laptop.",
      },
    ],
    lost: [
      {
        title: "Overload still costs requests",
        body: "At 2,500 transactions per second, an earlier version failed 1.2% of requests and P99 latency passed one second. It now refuses the extra ones quickly, so callers need a plan for a refusal.",
      },
      {
        title: "A suddenly slow model still hurts",
        body: "P99 reached 78 ms in the test where every model call was slow, because calls block the service until the breaker opens. I accepted that because a thread pool cost more under normal load.",
      },
      {
        title: "Subtle fraud gets through",
        body: "The model caught 52% of single, mildly unusual charges, measured on only 27 cases. The rules caught none.",
      },
      {
        title: "The backup rules have a gap",
        body: "When Redis is down, the rules that take over approve a domestic online charge of 9,999 at a high-risk merchant. That has to be settled before it blocks real payments.",
      },
    ],
    limits:
      "The transactions are synthetic, in the style of PaySim, so the fraud scores show that the pipeline works and not how it would do on real payments. The 5.9 ms run was recorded before caller keys and the overload limit were added, and the production setup has not run on a real server yet.",
  },

  {
    slug: "sql-regression-detector",
    name: "SQL Regression Detector",
    title: "Catching slow SQL before it ships",
    summary:
      "A GitHub Action for Postgres that predicts which queries a migration will slow down, and comments on the pull request. Version 1.0 can be added to any repository with SQL migrations.",
    headline: {
      value: "86 to 89%",
      label: "of injected slowdowns caught, vs 67 to 72% for Postgres's own cost estimate, across two machines",
    },
    chart: {
      title: "Injected slowdowns caught, out of 43",
      note: "Higher is better. Linux machine, pooled over 3 runs. False alarms: Postgres 5, my first version 3, my final model 11.",
      bars: [
        { label: "Postgres cost estimate", value: 31, display: "31" },
        { label: "My first version", value: 30, display: "30" },
        { label: "My final model", value: 37, display: "37", mine: true },
      ],
    },
    stack: ["Python", "PostgreSQL", "PyTorch", "scikit-learn", "GitHub Actions"],
    repo: "https://github.com/Ansh24-09/sql-regression-detector",
    how: [
      {
        title: "Read the current plans",
        body: "For every query in the workload, the check asks Postgres how it would run it today.",
      },
      {
        title: "Try the migration and undo it",
        body: "The pull request's migrations run inside a transaction. The check reads the new plans, then rolls everything back.",
      },
      {
        title: "Predict both runtimes",
        body: "Gradient-boosted trees and a PyTorch network over the plan tree each correct Postgres's estimate, and their predictions are averaged. They trained on 7,000 measured runs, 4,000 of them from randomly generated joins.",
      },
      {
        title: "Report on the pull request",
        body: "The check fails if a query is predicted to run at least 1.5 times slower and lose at least 5 ms.",
      },
    ],
    results: [
      {
        figure: "2.4 to 2.8x",
        body: "P90 prediction error on query shapes the model never saw, against 5.1 to 7.5x for Postgres's estimate. 1x would be perfect.",
      },
      {
        figure: "6 of 6",
        body: "queries it flagged in an example shop app, which it had never seen, were at least 5 times slower when measured. This was a small test: three dropped indexes and one primary key.",
      },
      {
        figure: "9x vs 1.11x",
        body: "Dropping one table's primary key made a query 9 times slower while Postgres's cost rose 11%. The model predicted 7.8x. That example is from one machine and did not reproduce on an Apple M3.",
      },
    ],
    lost: [
      {
        title: "More false alarms on one machine",
        body: "On Linux it raised 11 false alarms against 5 for Postgres. All were real slowdowns just under the benchmark's cutoff. On the Apple M3 it raised none.",
      },
      {
        title: "The worst predictions are still bad",
        body: "On new query shapes, the worst 1% of predictions are off by more than 10 times.",
      },
      {
        title: "Results depend on the machine",
        body: "On the Apple M3 the model missed a query that really slowed 2.4 times. It predicted 1.34, below the cutoff.",
      },
    ],
    limits:
      "The bundled model was trained on one schema, generated in the shape of TPC-H at a small scale (600,000 order lines). The benchmark queries come from templates that were also used in training.",
  },

  {
    slug: "learned-cache-sim",
    name: "Learned Cache",
    title: "Can a model beat LRU at choosing what to evict?",
    summary:
      "A C++ cache simulator that tests a learned eviction policy against five classical ones. It helps a little on some workloads, and it is much slower.",
    headline: {
      value: "9 of 15",
      label: "test setups won against the best classical policy, by 0.1 to 0.7 points of hit rate",
    },
    chart: {
      title: "Hit rate when popularity drifts",
      note: "Higher is better. Synthetic workload, 20,000-object cache. This is one of the learned policy's best cases.",
      bars: [
        { label: "LRU", value: 69.2, display: "69.2%" },
        { label: "W-TinyLFU", value: 69.5, display: "69.5%" },
        { label: "ARC", value: 70.9, display: "70.9%" },
        { label: "My learned policy", short: "Mine", value: 71.5, display: "71.5%", mine: true },
        { label: "Belady (knows the future)", value: 82.5, display: "82.5%" },
      ],
    },
    stack: ["C++17", "Python", "LightGBM"],
    repo: "https://github.com/Ansh24-09/learned-cache-sim",
    how: [
      {
        title: "Replay a trace",
        body: "The simulator runs a million accesses per test through LRU, FIFO, LFU, ARC, W-TinyLFU, the learned policy and Belady's optimum, which knows the future.",
      },
      {
        title: "Sample 16 candidates",
        body: "When the cache is full, the learned policy looks at 16 random objects instead of all of them.",
      },
      {
        title: "Predict the next use",
        body: "A LightGBM model estimates how long until each one is needed again, and the furthest one is evicted. A bad guess costs hit rate and never correctness.",
      },
      {
        title: "Train on the states it will meet",
        body: "My first eviction data came from a cache run by a perfect oracle, which taught the wrong lesson about old objects. I retrained on evictions made by the learned policy itself.",
      },
    ],
    results: [
      {
        figure: "75 of 75",
        body: "comparisons with separate Python versions of the policies match exactly.",
      },
      {
        figure: "0 difference",
        body: "between my C++ tree evaluator and LightGBM across 240,000 predictions.",
      },
      {
        figure: "92 to 96%",
        body: "of the best hit rate possible without seeing the future, on the two workloads where popularity stays fixed.",
      },
    ],
    lost: [
      {
        title: "It lost 6 of 15 setups",
        body: "The largest loss was 3.8 points of hit rate. On a workload type left out of training, ARC beat it at every cache size.",
      },
      {
        title: "It is about a thousand times slower",
        body: "Each eviction takes 13.4 microseconds at the default setting, while a whole LRU access takes about 13 nanoseconds. That might suit a disk or CDN cache, but not one in memory.",
      },
      {
        title: "Bigger models didn't help",
        body: "Going from 10 to 40 trees on one workload added delay and no hit rate.",
      },
    ],
    limits:
      "All five workloads are synthetic and every object counts as the same size. Testing on real traces is the next step.",
  },
];

export const profile: {
  name: string;
  intro: string;
  school: string;
  degree: string;
  years: string;
  progress: string;
  cgpa: string;
  email: string;
  github: string;
  linkedin: string;
  resume: string;
  location: string;
  story: string[];
  /** Set to null to leave this out of the About section. */
  lookingFor: string | null;
  certificates: { name: string; detail: string; href: string }[];
} = {
  name: "Shivansh Tripathi",
  intro:
    "I'm a CS (AI) undergraduate who builds machine learning into systems: schedulers, query-cost models and cache policies. I test each one against the default it aims to replace, and I report where it loses.",
  school: "Graphic Era Deemed to be University, Dehradun",
  degree: "B.Tech in Computer Science (AI)",
  years: "2024 to 2028",
  // From Shivansh on 2026-12-29. The semester needs updating each term.
  progress: "In my 6th semester, graduating in June 2028",
  cgpa: "8.12",
  email: "shivanshtripathi2409@gmail.com",
  github: "https://github.com/Ansh24-09",
  linkedin: "https://www.linkedin.com/in/shivansh-tripathi-65b546349",
  // The short resume, rebuilt without the phone number. Never replace it with the original.
  resume: "/resume/Shivansh_Tripathi_Resume.pdf",
  location: "Dehradun, Uttarakhand, India",
  story: [
    "I study computer science and AI in Dehradun. The four systems on this page all ask the same question: can a small model make a better choice than the rule a system uses by default?",
    "I've tried it on which LLM request to run first, which payment to stop, which query a migration will slow down, and what a full cache should throw out. Sometimes the model wins. Sometimes it doesn't: my cache model lost 6 of its 15 tests, and each project page has a section on what didn't work.",
    "I've also written a small transformer from scratch in PyTorch and proposed two bug fixes to FOSSASIA's open-source badge app. Now I'm building MessFit, a workout and mess-meal tracker for hostel students.",
  ],
  // Wording confirmed by Shivansh on 2026-12-29.
  lookingFor: "Looking for a summer 2027 internship in machine learning engineering or backend systems.",
  certificates: [
    // Two single IBM courses, not the full RAG and Agentic AI Professional Certificate.
    {
      name: "Build RAG Applications: Get Started",
      detail: "IBM course on Coursera, completed July 2026",
      href: "https://www.coursera.org/verify/1DKX088Q83DL",
    },
    {
      name: "Develop Generative AI Applications: Get Started",
      detail: "IBM course on Coursera",
      href: "https://www.coursera.org/verify/TXNGVMD5YR5O",
    },
    // These two are AWS training completions, not the AWS Certified credential. Keep the wording clear on that.
    {
      name: "Official Practice Exam for Solutions Architect Associate (SAA-C03)",
      detail: "AWS training completed June 2026",
      href: "/certificates/aws-saa-c03-practice-exam.pdf",
    },
    {
      name: "AWS Security Hub CSPM Getting Started",
      detail: "AWS training completed June 2026",
      href: "/certificates/aws-security-hub-cspm.pdf",
    },
  ],
};

// usedIn lists only projects whose code uses the skill. An empty list means the
// skill is on the resume but not in these four repos.
export const skills: { group: string; items: { name: string; usedIn: Project["slug"][] }[] }[] = [
  {
    group: "Languages",
    items: [
      { name: "Python", usedIn: ["predserve", "fraud-scoring-gateway", "sql-regression-detector", "learned-cache-sim"] },
      { name: "C++17", usedIn: ["learned-cache-sim"] },
      { name: "SQL", usedIn: ["sql-regression-detector", "fraud-scoring-gateway"] },
      { name: "Java", usedIn: [] },
      { name: "C", usedIn: [] },
    ],
  },
  {
    group: "Systems and backend",
    items: [
      { name: "LLM serving", usedIn: ["predserve"] },
      { name: "FastAPI", usedIn: ["predserve", "fraud-scoring-gateway"] },
      { name: "Redis and Lua", usedIn: ["fraud-scoring-gateway"] },
      { name: "asyncio", usedIn: ["predserve", "fraud-scoring-gateway"] },
      { name: "Circuit breakers", usedIn: ["fraud-scoring-gateway"] },
      { name: "Idempotency", usedIn: ["fraud-scoring-gateway"] },
      { name: "Load testing", usedIn: ["fraud-scoring-gateway"] },
      { name: "Cache policies", usedIn: ["learned-cache-sim"] },
    ],
  },
  {
    group: "Databases",
    items: [
      { name: "PostgreSQL", usedIn: ["sql-regression-detector", "fraud-scoring-gateway"] },
      { name: "Query plans (EXPLAIN)", usedIn: ["sql-regression-detector"] },
      { name: "Transactional DDL", usedIn: ["sql-regression-detector"] },
      { name: "MySQL", usedIn: [] },
      { name: "SQLite", usedIn: [] },
    ],
  },
  {
    group: "Machine learning",
    items: [
      { name: "LightGBM", usedIn: ["predserve", "fraud-scoring-gateway", "learned-cache-sim"] },
      { name: "PyTorch", usedIn: ["sql-regression-detector"] },
      { name: "scikit-learn", usedIn: ["predserve", "fraud-scoring-gateway", "sql-regression-detector"] },
      { name: "ONNX Runtime", usedIn: ["fraud-scoring-gateway"] },
      { name: "NumPy", usedIn: ["predserve", "fraud-scoring-gateway", "sql-regression-detector", "learned-cache-sim"] },
      { name: "Pandas", usedIn: ["predserve", "fraud-scoring-gateway"] },
      { name: "Matplotlib", usedIn: ["predserve", "fraud-scoring-gateway", "learned-cache-sim"] },
    ],
  },
  {
    group: "Tools",
    items: [
      { name: "Docker", usedIn: ["predserve", "fraud-scoring-gateway"] },
      { name: "GitHub Actions", usedIn: ["predserve", "fraud-scoring-gateway", "sql-regression-detector"] },
      { name: "Prometheus", usedIn: ["fraud-scoring-gateway"] },
      { name: "Grafana", usedIn: ["fraud-scoring-gateway"] },
      { name: "Git", usedIn: ["predserve", "fraud-scoring-gateway", "sql-regression-detector", "learned-cache-sim"] },
      { name: "Bash", usedIn: ["fraud-scoring-gateway", "sql-regression-detector", "learned-cache-sim"] },
      { name: "Make", usedIn: ["learned-cache-sim"] },
      { name: "Linux", usedIn: [] },
      { name: "AWS", usedIn: [] },
    ],
  },
];

export const more: { name: string; body: string; repo: string }[] = [
  {
    // Both pull requests were still open on 2026-12-29. Update this when they are merged or closed.
    name: "BadgeMagic fixes",
    body: "Two bug fixes I proposed to FOSSASIA's open-source LED badge app, now in review. One picks the right firmware for each badge model, and the other tells you when an update check fails.",
    repo: "https://github.com/fossasia/badgemagic-app/pulls/Ansh24-09",
  },
  {
    name: "In Your Way",
    body: "A Claude Code add-on that rewrites a rough prompt as a precise brief before Claude reads it. It falls back to your own words if the rewrite drops a detail it checks for, such as a file name or a number.",
    repo: "https://github.com/Ansh24-09/in-your-way",
  },
  {
    name: "Mini-GPT",
    body: "A small character-level transformer built from scratch in PyTorch, starting from a bigram model. Trained on a tiny Shakespeare sample, it overfits, and the README explains why.",
    repo: "https://github.com/Ansh24-09/mini-gpt",
  },
  {
    name: "MessFit",
    body: "A workout and mess-meal tracker for hostel students. It is in progress: the landing page and a backend skeleton exist, and the app itself comes next.",
    repo: "https://github.com/Ansh24-09/messfit",
  },
];
