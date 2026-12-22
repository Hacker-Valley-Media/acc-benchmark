import type { AgentFinalMessage, GradeResult, TaskDef } from "./types"

function normalize(text: string): string {
  return text.toLowerCase().replace(/\s+/g, " ").trim()
}

function looksLikeFailureAnswer(answer: string): boolean {
  const lower = normalize(answer)
  return [
    "could not",
    "couldn't",
    "cannot",
    "can't",
    "unable to",
    "failed to",
    "did not",
    "broken",
    "blank state",
    "not validate",
    "no final answer",
  ].some((piece) => lower.includes(piece))
}

function includesAll(answer: string, expected: string[]): boolean {
  const lower = normalize(answer)
  return expected.every((piece) => lower.includes(piece.toLowerCase()))
}

function includesAny(answer: string, expected: string[]): boolean {
  const lower = normalize(answer)
  return expected.some((piece) => lower.includes(piece.toLowerCase()))
}

function verdict(pass: boolean, reason: string): GradeResult {
  return { pass, score: pass ? 1 : 0, reason, mode: "deterministic" }
}

// The public file changes over time. Use only recorded tool results as the
// reference, never a live lookup, the agent's own answer or its citation.
function makefileGrade(final: AgentFinalMessage, outputs: readonly string[]): GradeResult | null {
  const evidence = final.evidence.join("\n")
  const response = final.answer + "\n" + evidence
  if (!/\bMakefile\b/i.test(response) || looksLikeFailureAnswer(response)) {
    return verdict(false, "Missing Makefile citation or unsuccessful read.")
  }
  const assignments = (text: string, field: string, source = false) => {
    // Require actual assignments in file text. A command such as
    // "cc --version 2>/dev/null" in the Makefile is unrelated.
    const separator = source ? "=" : "(?:=|:|is\\b)?"
    const pattern = new RegExp("\\b" + field + "\\b\\s*" + separator + "\\s*(\\d+)\\b(?!\\.\\d)", "gi")
    const plain = text.replace(/\\+[nrt]/g, " ").replace(/[\x60*]/g, "")
    return new Set(Array.from(plain.matchAll(pattern), m => m[1]))
  }
  const observed = outputs.join("\n")
  let missingReference = false
  for (const field of ["VERSION", "PATCHLEVEL"]) {
    const values = assignments(final.answer, field)
    const cited = assignments(evidence, field)
    if (values.size !== 1 || [...cited].some(value => !values.has(value))) {
      return verdict(false, "Missing or conflicting " + field + " in the answer and evidence.")
    }
    const reference = assignments(observed, field, true)
    if (reference.size !== 1) missingReference = true
    else if (!reference.has([...values][0])) return verdict(false, field + " disagrees with the captured Makefile.")
  }
  if (missingReference) return null // Incomplete or ambiguous capture needs the judge.
  return verdict(true, "Both values match the recorded tool output and the response cites the Makefile.")
}

function recoveryGrade(answer: string, expected: string[], outputs: readonly string[]): GradeResult {
  const text = normalize(answer).replaceAll("’", "'")
  // The URL alone doesn't establish what happened. Some browsers expose
  // their error page or navigation failure instead of the HTTP status.
  const reported = text.replace(/\/status\/404\b/g, "")
  if (!includesAll(text, expected) || !/\b(?:404|err_http_response_code_failure|error page)\b/.test(reported)) {
    return verdict(false, "Missing the navigation error or the recovered page content.")
  }
  // Error descriptions belong to the first navigation. Keep the failure
  // check for an agent that could not retrieve the second page.
  const boundary = text.search(/\/html\b|herman melville|moby-dick/)
  const error = text.slice(0, boundary)
    .replace(/\bpage (?:can't|couldn't|could not|cannot) be found\b/g, "")
    .replace(/\bmain page failed to load\b/g, "")
    .replace(/\bcontent script could not attach\b/g, "")
  // A verbatim sentence in the recovered document can itself sound like a
  // failure. Only exempt text we can find in a result containing the title.
  const recovery = text.slice(boundary)
  const blocked = recovery.split(/[.!?]+/).some(sentence => {
    const fragment = sentence.trim()
    if (!looksLikeFailureAnswer(fragment)) return false
    return !outputs.some(output => includesAll(output, expected.slice(1)) && normalize(output).replaceAll("’", "'").includes(fragment))
  })
  if (looksLikeFailureAnswer(error) || blocked) {
    return verdict(false, "The answer reports an unsuccessful recovery.")
  }
  return verdict(true, "Reported the navigation error and identified the recovered page content.")
}

// Settles only clear cases. Fail: a laureate appears nowhere in the answer. Pass: each year names its
// laureates and every other word is on the HARMLESS list. Anything else (an extra name, a citation, names
// before years, another year) returns null for the judge, which gets the key. As in the text checks, the
// evidence line is not graded.
const HARMLESS = new Set(("the and of on in by to as is are was were for 3 three most recent year years listed list lists page table wikipedia "
  + "winner winners won laureate laureates prize physics united states usa us uk belgium canada france").split(" "))
function laureatesGrade(answer: string, key: Record<string, string[]>): GradeResult | null {
  const plain = (s: string) => s.normalize("NFKD").replace(/\p{M}/gu, "").replaceAll("_", " ").toLowerCase()
  const [preface, ...parts] = plain(answer).split(/\b(20\d\d)\b/)
  const said: Record<string, string> = {}
  for (let i = 0; i < parts.length; i += 2) said[parts[i]] = (said[parts[i]] ?? "") + " " + parts[i + 1]
  const years = Object.keys(key).sort().reverse()
  if (Object.keys(said).some((year) => year > years[0])) return null
  const last = (name: string) => plain(name).split(" ").at(-1)!
  const absent = Object.values(key).flat().filter((name) => !new RegExp("\\b" + last(name) + "\\b").test(plain(answer)))
  if (absent.length) return verdict(false, "Missing " + absent.join(", ") + ".")
  let rest = preface
  for (const year of Object.keys(said)) {
    let names = said[year]
    for (const name of key[year] ?? []) {
      // "John J. Hopfield", "John Hopfield" or "Hopfield". Another first name stays behind and is not harmless.
      const named = new RegExp("\\b(?:" + plain(name).split(" ")[0] + "\\s+(?:[a-z]\\.?\\s+)?)?" + last(name) + "\\b", "g")
      if (!named.test(names)) return null
      names = names.replace(named, " ")
    }
    rest += " " + names
  }
  const clear = years.every((year) => said[year]) && (rest.match(/[\p{L}\p{N}]+/gu) ?? []).every((word) => HARMLESS.has(word))
  return clear ? verdict(true, "Named every laureate for " + years.join(", ") + ".") : null
}

export function deterministicGrade(task: TaskDef, final: AgentFinalMessage, outputs: readonly string[] = []): GradeResult | null {
  const expected = task.validator.expected ?? []
  if (!final.answer.trim()) {
    return {
      pass: false,
      score: 0,
      reason: "Answer was empty.",
      mode: "deterministic",
    }
  }
  switch (task.validator.type) {
    case "makefile_version":
      return makefileGrade(final, outputs)
    case "http_error_recovery":
      return recoveryGrade(final.answer, expected, outputs)
    case "text_in_answer":
      return {
        pass: !looksLikeFailureAnswer(final.answer) && includesAny(final.answer, expected),
        score: !looksLikeFailureAnswer(final.answer) && includesAny(final.answer, expected) ? 1 : 0,
        reason: !looksLikeFailureAnswer(final.answer) && includesAny(final.answer, expected)
          ? `Answer included expected text: ${expected.join(", ")}`
          : looksLikeFailureAnswer(final.answer)
            ? "Answer included failure language, so expected text was not treated as a valid pass."
            : `Answer missing expected text: ${expected.join(", ")}`,
        mode: "deterministic",
      }
    case "text_all_of_in_answer":
      return {
        pass: !looksLikeFailureAnswer(final.answer) && includesAll(final.answer, expected),
        score: !looksLikeFailureAnswer(final.answer) && includesAll(final.answer, expected) ? 1 : 0,
        reason: !looksLikeFailureAnswer(final.answer) && includesAll(final.answer, expected)
          ? `Answer included all expected text fragments.`
          : looksLikeFailureAnswer(final.answer)
            ? "Answer included failure language, so the expected fragments were not treated as a valid pass."
            : `Answer did not include all expected fragments: ${expected.join(", ")}`,
        mode: "deterministic",
      }
    case "text_any_of_in_answer":
      return {
        pass: !looksLikeFailureAnswer(final.answer) && includesAny(final.answer, expected),
        score: !looksLikeFailureAnswer(final.answer) && includesAny(final.answer, expected) ? 1 : 0,
        reason: !looksLikeFailureAnswer(final.answer) && includesAny(final.answer, expected)
          ? `Answer included one of the accepted text fragments.`
          : looksLikeFailureAnswer(final.answer)
            ? "Answer included failure language, so accepted fragments were not treated as a valid pass."
            : `Answer did not include any accepted fragment: ${expected.join(", ")}`,
        mode: "deterministic",
      }
    case "laureates_by_year":
      return laureatesGrade(final.answer, task.validator.expectedByYear ?? {})
    case "requires_judge":
      return null
  }
}
