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
    case "requires_judge":
      return null
  }
}
