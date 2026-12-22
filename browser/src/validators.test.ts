import { describe, expect, test } from "bun:test"
import type { AgentFinalMessage, TaskDef } from "./types"
import { deterministicGrade } from "./validators"
import { loadConfig } from "./utils"
import { answerOf } from "./matrix"

describe("deterministic benchmark grading", () => {
  test("does not accept expected substrings inside a failure answer", () => {
    const task: TaskDef = {
      id: "S5",
      name: "Request Override",
      category: "network",
      kind: "fixture",
      prompt: "Report the resulting row count.",
      validator: {
        type: "text_in_answer",
        expected: ["5"],
      },
    }
    const final: AgentFinalMessage = {
      answer: "I could not validate a count=5 request override because the page was broken. The observed resulting row count was 0.",
      evidence: [],
    }

    const grade = deterministicGrade(task, final)
    expect(grade).not.toBeNull()
    expect(grade?.pass).toBe(false)
    expect(grade?.reason).toContain("failure language")
  })
})

describe("public benchmark grading", () => {
  const tasks = loadConfig().suites.public_web
  const grade = (id: string, answer: string, evidence: string[] = [], outputs: string[] = []) =>
    deterministicGrade(tasks.find(task => task.id === id)!, { answer, evidence }, outputs)

  test("grades the two Makefile assignments against the tool output, with the citation in either field", () => {
    const output = ["# SPDX-License-Identifier: GPL-2.0\\nVERSION = 7\\nPATCHLEVEL = 4\\ncc --version 2>/dev/null"]
    expect(grade("P6", "VERSION=7 PATCHLEVEL=4", ["Root Makefile lines 2 and 3."], output)?.pass).toBe(true)
    expect(grade("P6", "Makefile VERSION = 6 and PATCHLEVEL = 12", [], ["VERSION = 6\nPATCHLEVEL = 12"])?.pass).toBe(true)
    expect(grade("P6", "Makefile VERSION **7** and PATCHLEVEL is 4", [], output)?.pass).toBe(true)
    expect(grade("P6", "VERSION = 7, PATCHLEVEL = 4", ["linux/Makefile"], ["VERSION = 7\\\\nPATCHLEVEL = 4"])?.pass).toBe(true)
  })

  test("a citation cannot rescue missing, wrong or contradictory Makefile values", () => {
    const output = ["VERSION = 7\nPATCHLEVEL = 4"]
    const evidence = ["Makefile shows VERSION = 7, PATCHLEVEL = 4"]
    for (const answer of ["VERSION = 7", "VERSION = 4 PATCHLEVEL = 7", "VERSION=7 PATCHLEVEL=40",
      "VERSION=70 PATCHLEVEL=4", "VERSION=7 PATCHLEVEL=4 or PATCHLEVEL=3", "I could not verify VERSION=7 PATCHLEVEL=4"]) {
      expect(grade("P6", answer, evidence, output)?.pass, answer).toBe(false)
    }
    expect(grade("P6", "VERSION=7 PATCHLEVEL=4", ["Makefile says PATCHLEVEL=5"], output)?.pass).toBe(false)
    expect(grade("P6", "VERSION=7 PATCHLEVEL=4", [], output)?.pass).toBe(false)
    expect(grade("P6", "VERSION=7 PATCHLEVEL=4", evidence, ["VERSION=8 PATCHLEVEL=3"])?.pass).toBe(false)
    // Missing or ambiguous observations need the fallback judge, never self-attestation.
    expect(grade("P6", "VERSION=7 PATCHLEVEL=4", evidence)).toBeNull()
    expect(grade("P6", "VERSION=7 PATCHLEVEL=4", evidence, [...output, "PATCHLEVEL=5"])).toBeNull()
  })

  test("accepts Perlis with an optional middle initial", () => {
    for (const name of ["Alan Perlis", "Alan J. Perlis (1966)", "Alan J Perlis"]) {
      expect(grade("P8", name)?.pass).toBe(true)
    }
    expect(grade("P8", "Alan Turing")?.pass).toBe(false)
    expect(grade("P8", "I could not verify Alan J. Perlis")?.pass).toBe(false)
  })

  test("the first navigation error and the quoted passage are requested content", () => {
    for (const report of [
      "HTTP ERROR 404 (This httpbin.org page can't be found).",
      "HTTP 404, the content script could not attach because the frame shows an error page.",
      "/status/404 returned net::ERR_HTTP_RESPONSE_CODE_FAILURE (main page failed to load).",
    ]) {
      const page = "Herman Melville - Moby-Dick. The old man toiled with a chronically broken back."
      expect(grade("P10", report + " /html shows " + page, [], [page])?.pass).toBe(true)
    }
  })

  test("still requires both the error and actual recovery", () => {
    for (const answer of [
      "/status/404 returned 200. /html shows Herman Melville - Moby-Dick.",
      "HTTP 404. I could not read /html to check for Herman Melville - Moby-Dick.",
      "HTTP 404. The /html page failed to load. Expected Herman Melville - Moby-Dick.",
      "HTTP 404. /html shows Herman Melville.",
      "HTTP 404. /html shows Moby-Dick.",
      "HTTP 404. /html did not show Herman Melville - Moby-Dick.",
      "HTTP 404. /html was broken. I expected Herman Melville - Moby-Dick.",
    ]) expect(grade("P10", answer)?.pass, answer).toBe(false)
  })

  test("P9 passes a complete list however it is phrased, whatever the evidence line says", () => {
    const misleading = ["2026 (Halzen, IceCube Neutrino Observatory; ref 129)"]
    for (const answer of [
      "2026: Francis Halzen; 2025: John Clarke, Michel H. Devoret, John M. Martinis; 2024: John J. Hopfield, Geoffrey Hinton",
      "The 3 most recent years listed: **2026**: Francis Halzen (Belgium). 2025: John Clarke, Michel Devoret and John Martinis (United States). 2024: John Hopfield (United States) and Geoffrey E. Hinton (Canada).",
      "2024 — Hopfield and Hinton; 2025 — Clarke, Devoret, Martinis; 2026 — Halzen.",
      "2026: Francis Halzen; 2025: Clarke, Devoret, Martinis; 2024: Hop\ufb01eld and Hinton",
      "2026: _Francis Halzen_; 2025: Clarke, Devoret, Martinis; 2024: Hopfield and Hinton",
    ]) expect(grade("P9", answer, misleading)?.pass, answer).toBe(true)
  })

  test("P9 fails when a laureate is missing, and evidence cannot supply one", () => {
    const complete = ["2026: Francis Halzen; 2025: John Clarke, Michel H. Devoret, John M. Martinis; 2024: John J. Hopfield, Geoffrey Hinton"]
    for (const answer of [
      "2025: John Clarke, Michel H. Devoret, John M. Martinis; 2024: John J. Hopfield, Geoffrey Hinton; 2023: Pierre Agostini, Ferenc Krausz, Anne L'Huillier",
      "2026: Francis Halzen, 2025: John Clarke, 2024: John J. Hopfield",
      "some winners",
    ]) expect(grade("P9", answer, complete)?.pass, answer).toBe(false)
  })

  test("P9 leaves every unclear answer to the judge", () => {
    const rest = "2025: Clarke, Devoret, Martinis; 2024: Hopfield and Hinton"
    for (const answer of [
      "2026: Halzen and IceCube; " + rest,
      "2026: Francis Halzen (jointly with the IceCube Collaboration); " + rest,
      "2026: Francis Halzen and Jane Q. Doe; " + rest,
      "2026: F. Halzen; " + rest,
      "2026: Francis Halzen (for neutrino astronomy) and Roger Penrose; " + rest,
      "2026: Francis Halzen and the “IceCube Collaboration”; " + rest,
      "2026: Francis Halzen and A. Nobel; " + rest,
      "Roger Penrose shared the 2026 prize with Francis Halzen; " + rest,
      "2026: francis halzen and roger penrose; 2025: clarke, devoret, martinis; 2024: hopfield and hinton",
      "2026: Francis Halzen, for contributions to the IceCube Neutrino Observatory; " + rest,
      "2026: Francis Halzen; " + rest + " (2023: Pierre Agostini, Ferenc Krausz, Anne L'Huillier)",
      "2027: Doe; 2026: Francis Halzen; " + rest,
      "2026: Clarke, Devoret, Martinis; 2025: Halzen; 2024: Hopfield and Hinton",
      "2026: Francis Halzen; 2025: John Clarke, Robert Devoret, John Martinis; 2024: John J. Hopfield, Geoffrey Hinton",
      "Francis Halzen (2026); John Clarke, Michel Devoret and John Martinis (2025); John Hopfield and Geoffrey Hinton (2024)",
    ]) expect(grade("P9", answer), answer).toBeNull()
  })

  test("the evidence line never stands in for a missing answer", () => {
    expect(answerOf("ANSWER:\na\nmore\nEVIDENCE: b")).toBe("a\nmore")
    expect(answerOf("Done. ANSWER: a\nEVIDENCE: b")).toBe("a")
    expect(answerOf("no label, a\nEVIDENCE: b")).toBe("no label, a")
    expect(answerOf("ANSWER:\nEVIDENCE: b")).toBe("")
    expect(answerOf("EVIDENCE: the page gives the answer: b")).toBe("")
  })

  test("open-ended questions still use the judge", () => {
    expect(grade("P3", "some repo metadata")).toBeNull()
  })
})
