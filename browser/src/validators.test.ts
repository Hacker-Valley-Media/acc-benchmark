import { describe, expect, test } from "bun:test"
import type { AgentFinalMessage, TaskDef } from "./types"
import { deterministicGrade } from "./validators"
import { loadConfig } from "./utils"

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

  test("other public questions still use the judge when required", () => {
    expect(grade("P3", "some repo metadata")).toBeNull()
    expect(grade("P9", "some winners")).toBeNull()
  })
})
