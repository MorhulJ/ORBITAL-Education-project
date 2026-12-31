# Classroom evidence and defense rehearsal

[Checklist](README.md) · Prepared on 29 December 2026. These are proposed activities and scoring criteria. No pupil trial, teacher endorsement or learning gain is recorded.

## What the current build can demonstrate

The problem is that a pupil can name an orbit or a season without being able to predict what changes it. Use the visual model to ask a question, vary one input, observe the result and explain a limitation. The intended audience in [TZ §§1, 5–6](../TZ.md) includes natural science in grades 5–6, physics in 7–9 and astronomy in 10–11. Confirm the actual syllabus with the subject teacher.

| Need and planned topic | Current activity | Evidence to ask for | Still planned |
|---|---|---|---|
| Grades 5–6, topics 1–2 · scale and seasons | In Explore find Earth, switch scales and compare the two solstices in By date. | Identify the sunward hemisphere and explain why apparent size can change while the date stays fixed. | Guided course, assignments and recorded answers |
| Grades 7–9, topics 5 and 7 · circular motion and gravity | In Sandbox compare a baseline orbit with one changed velocity. Show the center of mass and velocity arrows. | Predict the change, name the controlled variables and distinguish prediction from observation. | Curriculum lab instruments, automatic checks and teacher reports |
| Grades 10–11, topics 10–11 · satellite motion | Compare the circular and escape suggestions for identical initial position and mass in a simple pair. Contrast a figure-eight with the unequal triple. | Explain the two-body assumption and why a third mass can change the result. | Graded experiments and saved learning history |
| Teacher-led bilingual demonstration | Switch between Ukrainian and English, navigate by body, pause, resize and restore a synthetic saved system. | Locate the same control in both languages and identify units. Check readability from the back of the room. | Full classroom workflow, verified device accessibility, narration, Guide and offline synchronization |

## Rehearsal script for the actual build

Use an isolated browser profile, synthetic system names, a prechecked local build and [run instructions](../../README.md). Record commit, browser, hardware, locale and any failed step. A locally served build does not establish offline sync or device coverage.

1. **One minute · problem.** Ask “If Earth is closer to the Sun, should both hemispheres have summer together?” Take a prediction before moving the camera.
2. **Two minutes · seasons.** Pause Explore, select Earth and turn on **By date**. Compare 21 June and 21 December 2026. Show the north pole tilted toward then away from the Sun. Compare 20 March and 23 September. Switch illustrated and true scale. The sign should follow the date. Show the [reference table](../../ASTRONOMY.md#earth-seasons-in-by-date-mode) alongside the screen. Exact declinations are test evidence, not an asserted on-screen reading.
3. **Three minutes · controlled experiment.** Load Stable planetary orbit, pause and reset to the initial pair. Record separation and velocity components. Save a synthetic baseline locally. Show the center of mass and trail. Run for about 1,200 simulated seconds, then restore. Edit only Aeris's tangential Z velocity to 90% of the original value. Keep mass, starting position and the other components fixed. Ask the jury to predict the path. Run the same interval, watching for a smaller separation and a less circular path. Compare the dashed preview with actual history. Restore the baseline and explain why history starts empty. Use Mm and km/s, never pixel lengths. The [exact-tick comparison](README.md#evidence-log) provides reference values for this exercise. See [scenario initial conditions](../../client/src/shared/lib/physics/scenarios.ts) and [editor and save behavior](../../SANDBOX.md).
4. **Two minutes · technical defense.** Show the [diagram and tests](README.md), point to one failed regression followed by its correction, explain the numerical limits, then cover third-party assets and AI contributions. Each entrant should be able to explain the other demonstration and one limitation unassisted.

This eight-minute internal rehearsal leaves seven minutes for questions within the [world online slot](rules.md). Adapt after the partner confirms its format. Have a labelled screen recording and stills for equipment failure. Mark captures with build and date. Retest projection, keyboard access, contrast, touch and language changes on the actual hardware.

## Proposed evaluation protocol

**Approval required before recruitment.** Owners and school appoint a subject teacher and evidence custodian. School and responsible adult approve participant safeguards, voluntary participation, access, retention and deletion under the [privacy checklist](disclosure.md). Keep consent records separate from observations. No names in examples, voice capture, screen recordings of pupils, personal accounts, external services or school grades.

- **Scope.** [TZ §14.3](../TZ.md) targets at least five pupils from different groups and one subject teacher by **22 February**. Seek coverage of all three intended bands. A supervised simulator exercise is feasible once approved. The specification also requires each person to complete a lesson without help from the team. That test remains blocked until a real lesson exists. Record a facilitator intervention as assisted even if the task finishes.
- **Method.** Freeze the build and a short age-appropriate task card. Use equivalent Ukrainian and English instructions reviewed by the teacher. Log locale and device class, task, duration, correct prediction, observed result, explanation score, hints, failure reason and suggested fix without identifying participants. Use a different but comparable transfer question after the activity. Keep only aggregate results for publication.
- **Reporting.** Record numerator and denominator, incomplete and assisted attempts, time range and median by task. Do not pool results from unequal tasks or infer a causal effect from five volunteers. Keep small identifiable subgroups private. Record each difficulty, change or reason for deferral, reviewer, build and retest result.

| Proposed internal measure | Decision rule for the next review |
|---|---|
| Independent task completion | At least 80% finish their assigned exercise within five minutes without team help. Count abandonment as incomplete. |
| Understanding | One point for a correct prediction on the transfer question, one for a causal explanation and one for naming a model limitation. Target at least 80% scoring 2/3 or higher. Report baseline and transfer scores separately. |
| Teacher accuracy review | Teacher checks season signs, units, scale, terminology, orbit assumptions and curriculum fit in each language. Zero unresolved critical scientific errors before classroom use. |
| Language and access | Run both language paths, record missing strings and blocked controls. Target zero blocking issues. Report untested devices explicitly. |
| Lesson acceptance later | Record independent completion or difficulty for every participant, including the teacher. Verify assignment, answer handling and result visibility separately when implemented. |

**Blank aggregate record** · Build/date ___ · task and language ___ · attempted ___ · completed unaided ___ · assisted ___ · incomplete ___ · median/range ___ · baseline/transfer ___ · issue and correction ___ · teacher decision ___ · retest ___ . These targets are internal and carry no INFOMATRIX scoring weight of their own.
