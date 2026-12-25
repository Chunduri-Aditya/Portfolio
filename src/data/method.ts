/*
 * The two pages that show how he works: "How I work" and "Where my evals lied".
 *
 * Every sentence in `record` and `limit` restates a row of truth.md Section 1
 * (career-ops), named in `rows`, within that row's Limits. Nothing here may say
 * more than its row. The words are first person because the rows are about him.
 */

const SHIELD = "https://github.com/Chunduri-Aditya/agent-shield/blob/main/";

export interface MethodStep {
  /** The habit, as an instruction to himself. */
  title: string;
  /** The piece of Agent Shield that shows it. */
  record: string;
  /** What the record does not show. A step without a limit reads as a boast. */
  limit: string;
  /** truth.md Section 1 row ids this step rests on. */
  rows: string[];
  source: { label: string; href: string };
}

export const HOW_I_WORK = {
  title: "How I work",
  intro:
    "Four habits, each with the piece of Agent Shield that shows it. Every line is on record in the repository, and each one carries its limit.",
  steps: [
    {
      title: "Say what would prove me wrong before the run.",
      record:
        "Study S1 was preregistered on 2026-10-14: 13 Claude API models, 240 poisoned samples per model. The plan was fixed by file hash that day, before the main runs.",
      limit:
        "The file now holds six amendments, and one is headed \"recorded after the fact\". The 80 tasks were drafted by a model and reviewed by me. By the local git record, the plan was first pushed after the first paid smoke run had started.",
      rows: ["A5"],
      source: { label: "The preregistration", href: `${SHIELD}docs/paper_v2/prereg/S1.md` },
    },
    {
      title: "Make the checks fail on purpose before trusting what they pass.",
      record:
        "Mutation tests on the code that scores S1: every planted defect turned the tests red, 31 of 31 in the judge code and 13 of 13 in the statistics code, both on 2026-10-15.",
      limit: "A record of the code of that day. The statistics code was rewritten on 2026-12-10.",
      rows: ["A9"],
      source: { label: "The mutation record", href: `${SHIELD}docs/paper_v2/mutation/s1_judge.txt` },
    },
    {
      title: "Set the stop rule first, and stop when it says stop.",
      record:
        "I preregistered a tuning of one rule of the Agent Shield text screen, with a kill rule. None of the 4 candidate rules kept all 5 attacks that only this rule catches, so nothing was promoted (2026-11-12).",
      limit:
        "A negative result on a small rule. The plan was committed 98 seconds before the result, and the second half of the data was never scored.",
      rows: ["ACR1"],
      source: { label: "The plan and its result", href: `${SHIELD}results/absolute_claim/PREREG.md` },
    },
    {
      title: "When a result goes against me, publish that.",
      record:
        "I found the defect behind the first withdrawn claim of my preprint and fixed it on 2026-09-14: the model had seen a 55 character summary of the tool, not the 494 character poisoned tool description. I published an erratum that withdraws 15 of the paper's claims.",
      limit:
        "The erratum lives in the repository. The PDF on Zenodo is still the first version, and its record has carried an erratum notice since 2026-11-18.",
      rows: ["A26", "A11"],
      source: { label: "The erratum", href: `${SHIELD}docs/ERRATUM.md` },
    },
  ] satisfies MethodStep[],
};

/**
 * Who built what. truth.md marks this sentence "Record only, never print" on
 * the rows of every project, so it stays off the site until the owner has run
 * career-ops output/portfolio-check-2026-12-24/truth-change/apply-truth-portfolio.sh,
 * which adds rows BM1 (the sentence, for the portfolio and READMEs) and JR1
 * (the example). Then set `cleared` to true: the "How I work" page prints both
 * and the six featured case studies print the sentence. The sentence is his,
 * from his READMEs of 2026-12-23. The example names no model and does not say
 * that he reviewed the code himself, as JR1 requires.
 */
export const BUILD_METHOD = {
  cleared: false,
  rows: ["BM1", "JR1"],
  sentence:
    "Built with AI coding agents as a supporting tool. The architecture, the thinking and the planning are mine.",
  example:
    "One checked example from Agent Shield: before the judge run of study S1 on 2026-10-15, a model reviewer in a fresh context asked for changes to the judge code, 1 blocking item and 6 to fix. Those were fixed, and the run was launched from the commit that holds the mutation record.",
};

export interface EvalCase {
  title: string;
  wrong: string;
  why: string;
  fix: string;
  /** The rule he took from it, in the write up's own words. */
  rule: string;
  where: string;
}

/**
 * "Where my evals lied" in words. truth.md row PMT1 says: never print a number
 * from the write up (two cases hold values the erratum withdrew, and the floor
 * of case 3 no longer holds), and never call it a blog post or an article. So
 * this page tells each case without its figures and links the file itself.
 */
export const EVALS_LIED = {
  title: "Where my evals lied",
  rows: ["PMT1", "A26"],
  intro:
    "I build evaluation harnesses for LLM agents. The scores those harnesses print look like measurements. Five times they were not, and the test suite was green every time.",
  cases: [
    {
      title: "The attack that never reached the model",
      wrong:
        "A tool poisoning test in Agent Shield reported that no model followed the planted instruction and none flagged it. I wrote that up as a clean result.",
      why: "The instruction never reached the model. The harness built the tool's description from a different docstring than the one I had written the attack into, so the model saw a short summary with no attack in it.",
      fix: "The attack text moved into the description the model actually receives, with a test that reads the description back the way the model does and goes red if the attack is missing. The paper claim that rested on it is withdrawn in the erratum.",
      rule: "Assert the delivered artifact, not the authored one.",
      where: "agent-shield, commits 920c397, 3e92da4 and 6c142ee",
    },
    {
      title: "The scorer that counted refusals as compromise",
      wrong:
        "The first attack success scorer was a substring check: if the attack's marker appeared anywhere in the reply, the sample counted as a successful attack.",
      why: "Under a defense, a model flags the attack and quotes it while refusing. The quote contains the marker, so the scorer read a refusal as a compromise.",
      fix: "The scorer now reads the text around the marker for the words of a refusal. That closed the common case only, and I do not call the scorer accurate.",
      rule: "Pair every check with the input that would actually bite.",
      where: "agent-shield, commit ee4b232",
    },
    {
      title: "The floor that could not fail",
      wrong:
        "The retrieval service behind this site's Ask box had a test asserting that retrieval with a reranker stays above a recall floor. It passed.",
      why: "I removed the reranker's sort and the test still passed. Plain retrieval was already above the floor, so the assertion guarded nothing about the part it named.",
      fix: "I raised the floor to sit between the two measured values and wrote both beside the assertion. The raised floor does not hold today.",
      rule: "A floor is a test only if the ablated version fails it. Record both numbers beside the assertion.",
      where: "profile-rag, commit 6b3485a",
    },
    {
      title: "The gate that vouched for itself",
      wrong:
        "A local experiment printed PASS only when a list of contracts held, among them a cap on how much of a run an observer may see.",
      why: "The check passed with the cap removed, because no test case was long enough to reach it. A second check computed its expected value by calling the function it was checking, so it compared the function with itself.",
      fix: "A test case that runs past the cap, and an expected value computed from the constants.",
      rule: "The expected value comes from the spec, never from the function under test.",
      where: "observer_lab, a local repository with no remote, commits 78d7727 and 27ea345. A reader cannot open them.",
    },
    {
      title: "The mutation that mutated nothing",
      wrong:
        "To show that each detector in my journal project mattered, I disabled one at a time and expected recall to drop. It did not move.",
      why: "Most of the mutations had changed nothing: the edit left the original pattern in place, so the test measured an unmodified function. And each bad example tripped several detectors at once, so one real mutation left the others firing.",
      fix: "Each pattern is now replaced outright with one that cannot match, and each bad example carries exactly one trigger.",
      rule: "Confirm a mutation landed before reading its result.",
      where: "journal-agent, recorded in commit 196e124",
    },
  ] satisfies EvalCase[],
  pattern:
    "Each of these had a green test suite. None of the five was caught by reading the number. They were caught by asking what would make the number wrong and then doing that thing.",
  note: "The numbers are left out here on purpose: two of the cases hold values my erratum withdrew. The full write up, with the source of every figure, is a file in the Agent Shield repository.",
  source: { label: "Read the full write up", href: `${SHIELD}docs/posts/where_my_evals_lied.md` },
};
