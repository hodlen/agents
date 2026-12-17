---
name: html-plan
description: Write an implementation plan or stage review as an interactive local page. State each promise with the exhibit that proves it, put decisions beside the claims they change, and share a review URL where the reader approves or sends feedback. Use for /html-plan or a requested implementation plan, RFC, design, or stage review for a multi-file change.
license: Apache-2.0
metadata:
  upstream: https://github.com/anthropics/claude-plugins-community/tree/06ec7b6a0a82bdc4bec44bd82d4368c42f20d7c1/html-plan/skills/html-plan
---

# html-plan

Plan this: $ARGUMENTS

**Spend the reader's time on decisions only they can make.** Check facts, make delegated choices and apply earlier answers before you write. Show the outcome in the closed tree. Put each consequential tradeoff beside the claim it changes, with your recommendation and the cost of reversing it. Only explicit approval authorizes the stated work.

1. **Write `plan.html`.** Start with the source material and the annotated example below. Look up a block only when you need syntax the example does not show.
2. **Serve the page.** Run the command below in a background tool session. It checks and bundles your HTML, then prints the URL once the page is ready. Share that URL and leave the session running. Reserve browser, HTTP, or `runtime/` source inspection for a requested check or a reported failure.

   ```sh
   node "$HOME/.agents/skills/html-plan/runtime/review.mjs" plan.html
   ```

3. **Get the response from the same session.** On **User Response**, the command saves a new Markdown file beside the plan, prints its absolute path and the reader's response, then exits. Read it as [the response section](#use-the-readers-response) says: until the reader approves, hold the work the page covers.

**When the page cites files**, start the command in the source directory (the project root or the folder containing the contract). Pass the full path to `plan.html` if you wrote it elsewhere. For example, with a ledger as your working directory, `src="CONTRACT.md"` reads that ledger's contract.

In Codex, use `exec_command` with `tty=true` and `yield_time_ms=1000`. With restricted networking, also set `sandbox_permissions="require_escalated"` and give listening on `127.0.0.1` as the reason. If you replace a review before the reader responds, send Ctrl-C to its session. For other installations, use the `runtime/review.mjs` beside this SKILL.md.

## The tree

Each level answers one question, and the question picks the exhibit. Promises come before mechanisms, and mechanisms before lines, so the reader judges what consumers get before how it is built. The top level has room for five promises, plus the shared and scope claims at the end.

| Level | Answers | The claim is | Exhibit |
|---|---|---|---|
| `h1` | What is this? | a title: the change and the place, 3 to 7 words | none |
| `details.thread` | Why? | — | the user's own words, as closed quotes |
| `doc-approves` | What does Approve allow? | — | the work an approval starts and where you stop, from this conversation |
| 1 | What can a consumer rely on? | a promise to a user, caller, or operator, including what they get when it fails | the consumer's view: `doc-mock` for a screen, `doc-machine` for a lifecycle, `doc-code` for a call or a test sketch, `doc-schema` for data |
| 2 | Who keeps it, and how? | the owner: one entrypoint, rule, or record | `doc-calls`, `doc-schema`, a signature, or a test sketch |
| 3 (optional) | Which lines change? | `file:line` | `doc-code diff` or a new declaration |

1. **Read first.** Find the consumers, entrypoints, records, and existing owners the change touches. Note exact paths, lines, and the user's words.
2. **Write the level-1 promises** and read them aloud. Fix them before anything else. A failure the consumer can see is a promise of its own.
3. **Put the decisive case beside the choice it changes.** Give the smallest input or sequence where alternatives diverge. Show the expected outcome and its basis, or ask the reader to choose between outcomes. For a rule, use a test sketch in the project's test language covering normal, boundary and failure cases. Distinguish proposed tests from observed results.
4. **Name the owner at level 2.** Prefer an existing owner. For a new one, the claim says why no existing owner fits.
5. **Put each edit under the claim it serves.** Show the proposed `doc-code diff` or `doc-schema diff`. Mark new paths and put each public or shared declaration on its own line for comments.
6. **Flag what you did not check.** Put an assumption the plan relies on as a `<doc-note tone="risk">` under the claim that needs it, with the check that will settle it.

**Say what Approve allows.** Write `<doc-approves>` from this conversation, in at most two short items: the work an approval starts, and where you stop and come back. If the project has review stops, end at the next one; if not, name what you will deliver and stop there. Never let it cover more than the reader asked for. Rewrite it in each revision for what an approval would start then.

Keep the page and its responses with the task's working files, such as its ledger, not with the project docs: the page records a proposal, not current behavior.

For an interface review, name the interface and callers that need edits in the closed tree. Title the call tree with its option and show only changed callers and calls (`~`, `+`, `-`). Point each caller row at the invocation in its body. Open its before/after diff on that row. Link the callee to the declaration diff. Omit the tree when no caller needs an edit. Before a large change, show which modules each option touches and whether the existing owner can do the work.

**Match the page to the decision.** Use the project's review stages only when they apply.

- **Design.** Let the reader judge how the parts fit together before opening diffs. Trace one concrete example across owners and interfaces. Show where alternatives change the outcome.
- **Refinement.** Lead with changes since approval. Show the actual work, deviations and each remaining check. Ask the project's freeze question before moving to Acceptance.
- **Acceptance.** Show verified outcomes and any gaps. Let the reader point out excess. Choose the cuts yourself and verify them.

On a revision, tell the reader what changed and where to look when you share the URL. If a decision must reopen, cite the evidence and name the work it affects. For an existing guarantee, quote only the relevant lines, such as `<doc-code src="CONTRACT.md" lines="18-20" lang="md" wrap></doc-code>`.

## Adapt this complete page

Replace the sample request, file counts, and exhibits with evidence for the actual change.

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <title>Pinned Notes</title> <!-- a name: 2-4 words -->
  <link rel="stylesheet" href="htmlplan.css"> <!-- keep both asset names; review.mjs resolves them -->
  <script src="htmlplan.js" defer></script>
</head>
<body>
<header>
  <h1>Pinned Notes in the Notebook</h1> <!-- a title, not a sentence. No label line above it -->
  <doc-changes changed="2"></doc-changes> <!-- count files the plan will add, change or delete; omit this tag for a presentation with no file changes -->
  <details class="thread"><summary>Why</summary> <!-- WHY: the user's own words; for a document quote, use via="doc" and where="CONTRACT.md:18" -->
    <doc-quote via="prompt" from="the user">Keep my pinned notes at the top. Limit how many I can pin.</doc-quote>
  </details>
  <doc-approves> <!-- WHAT APPROVE ALLOWS: the work it starts and the stop; it comes back verbatim with the approval -->
    <ul><li>I build the pin rule in <code>NoteStore</code> and the pinned list, with their tests.</li>
      <li>Then I stop and show you the result before the pin button ships.</li></ul>
  </doc-approves>
</header>
<main><doc-plan>
  <doc-claim> <!-- 1 · WHAT -->
    <p>Pinned notes appear first in the notebook.</p> <!-- first child: the claim -->
    <doc-mock frame="none" w="360"><template>
      <strong>Pinned</strong><ul><li>Trip checklist</li><li>Train times</li></ul>
      <strong>Other notes</strong><ul><li>Groceries</li></ul>
    </template></doc-mock> <!-- then ONE exhibit -->
    <doc-ask id="pin-order"> <!-- a decision sits on the claim it changes, before child claims -->
      <p>Which pinned note comes first?</p>
      <label><input type="radio" name="pin-order" value="newest" data-rec>Last note pinned <small>Find the note you just pinned first.</small></label>
      <label><input type="radio" name="pin-order" value="title">Alphabetical <small>Find a note by its title.</small></label>
    </doc-ask>
    <doc-claim> <!-- 1.1 · HOW -->
      <p>The list sorts pinned notes by the time of the pin.</p>
      <doc-code diff file="src/notes/list.sql" start="1" title="Notebook list query (changed)" lang="sql"><script type="text/plain">
 SELECT title FROM notes
-ORDER BY title, id;
+ORDER BY pinned_at DESC NULLS LAST, title, id;
      </script></doc-code>
    </doc-claim>
  </doc-claim>
  <doc-claim>
    <p>A repeat pin succeeds at the limit.</p>
    <doc-code title="Test sketch at the selected limit" lang="ts"><script type="text/plain">
const full = storeWith(limit, note);
expect(full.pin(note)).toEqual(ok());
expect(full.pinnedCount()).toBe(limit);
expect(full.pin(other)).toEqual(err(PinLimitReached));
    </script></doc-code>
    <doc-ask id="pin-repeat">
      <p>The notebook is full. What must a retry of the last pin return?</p>
      <label><input type="radio" name="pin-repeat" value="ok" data-rec>Success. The note is already pinned and uses no extra slot.</label>
      <label><input type="radio" name="pin-repeat" value="error">Limit reached. Reject every pin request while full.</label>
    </doc-ask>
  </doc-claim>
  <doc-claim>
    <p>A user can pin up to five notes, even across tabs.</p>
    <doc-code title="Test sketch for the five-note option" lang="ts"><script type="text/plain">
expect(storeWith(4).pin(note)).toEqual(ok());
expect(storeWith(5).pin(note)).toEqual(err(PinLimitReached));
    </script></doc-code>
    <doc-ask id="pin-limit">
      <p>How many notes can a user pin?</p>
      <label><input type="radio" name="pin-limit" value="5" data-rec>5 notes</label>
      <label><input type="radio" name="pin-limit" value="10">10 notes</label>
    </doc-ask>
    <doc-claim> <!-- 3.1 · WHO KEEPS IT -->
      <p><code>NoteStore.pin()</code> must reserve the last slot only once.</p>
      <doc-code file="src/notes/store.test.ts" title="Two-tab test sketch" lang="ts"><script type="text/plain">
const book = storeWith(limit - 1);
const results = await raceForLastSlot(book, note, other);
expect(results).toEqual(expect.arrayContaining([ok(), err(PinLimitReached)]));
expect(book.pinnedCount()).toBe(limit);
      </script></doc-code>
      <doc-note tone="risk">Before you choose the write path, test two connections to the store. Make both read one free slot before either writes, or show how the store prevents this. Reject two successes. A serial run cannot settle this.</doc-note>
    </doc-claim>
  </doc-claim>
  <doc-claim aux="scope"><p>Search keeps its current sort order.</p></doc-claim>
</doc-plan></main>
</body></html>
```

Choose the example that answers the reader's question:

| The reader asks | Example to adapt |
|---|---|
| What will I see? | The pinned-notes mock above, or a [mock with a pin on the changed control](references/blocks.md#doc-mock--real-html-in-a-frame-scaled-to-fit). |
| What happens after I cancel or retry? | A [state machine with the screen for each state](references/blocks.md#doc-machine--a-lifecycle-with-the-screen-for-each-state). |
| Which calls change? | A [call tree with links to code](references/blocks.md#doc-calls--what-changes-as-call-trees). |
| Which fields can I edit? | An [editable schema in the project's language](references/blocks.md#doc-schema--a-data-shape-as-text-in-its-own-language). |

In this example the SDK can read the account time zone. Put these blocks in the level-2 scheduling claim. Match each `createScheduled` row to the declaration with `@ path:line` and `at`, as in the [scheduled-send plan](examples/scheduled-send.html).

```html
<doc-calls title="Caller sets the time zone" caption="The composer and CLI each pass a zone." context="1">
  <script type="text/plain">
~ scheduleFromComposer(draft)       @ web/src/composer/schedule.ts:26
~   createScheduled(draft, zone)    @ sdk/src/scheduled.ts:18
~ scheduleFromCli(draft)            @ cli/src/schedule.ts:33
~   createScheduled(draft, zone)    @ sdk/src/scheduled.ts:18
  </script>
  <template for="scheduleFromComposer"><doc-code diff file="web/src/composer/schedule.ts" start="26" lang="ts"><script type="text/plain">
-return createScheduled(draft)
+return createScheduled(draft, composer.timeZone)
  </script></doc-code></template>
  <template for="scheduleFromCli"><doc-code diff file="cli/src/schedule.ts" start="33" lang="ts"><script type="text/plain">
-return createScheduled(draft)
+return createScheduled(draft, options.timeZone)
  </script></doc-code></template>
</doc-calls>
<doc-ask id="zone"><p>Who sets the time zone for a local send time?</p>
  <label><input type="radio" name="zone" value="account" data-rec>SDK reads the account setting. Both callers keep their calls.</label>
  <label><input type="radio" name="zone" value="caller">Callers choose. The composer and CLI must each pass a zone.</label>
</doc-ask>
<doc-claim at="sdk/src/scheduled.ts:18">
  <p><b>scheduled.ts:18</b> - createScheduled()</p>
  <doc-code diff file="sdk/src/scheduled.ts" start="18" title="If callers choose the zone" lang="ts"><script type="text/plain">
-export declare function createScheduled(draft: Draft): Promise<Scheduled>
+export declare function createScheduled(draft: Draft, zone: TimeZone): Promise<Scheduled>
  </script></doc-code>
</doc-claim>
```

## Rules

The review command checks 2, 3, 5, 6, 7 and 11. The rest are yours to check.

1. **Split the top level by promise.** Never by file, layer or order of work. A promise is the one split the reader can judge without reading code.
2. **Every claim at levels 1 and 2 is a sentence that can be true or false.** “A user can hold 50 scheduled messages at most.” Not “Message limit”. About 12 words at most. A level-3 claim is only a place: `file:line · symbol`.
3. **One exhibit per claim.** A second exhibit means a second claim.
4. **The closed tree is the summary.** Read only the level-1 claims aloud. They must tell the whole change. So write no TL;DR, no sections and no steps list.
5. **At most 5 children and 3 levels.**
6. **A decision sits on the claim it changes**, after the exhibit and before any child claims. Ask only about open design choices the reader needs to make. Mark the option you recommend with `data-rec` and show what each option changes; never pre-check one, so an unanswered choice stays visible. If all choices are settled, ask none: the reader approves the page or sends feedback.
7. **End with `aux="shared"`**, for a record or part several claims use (skip it if there is none), **and `aux="scope"`**, for what is not changing.
8. **Use real sources.** Cite the baseline path and line for a proposed edit. Use `src="path" lines="a-b"` for a presentation of existing code. Mark new code and tests as a sketch in the title. Quote the user's words; do not reword them.
9. **Schemas are text in the project's own language**: TypeScript, SQL, protobuf. Never a table or a made-up notation.
10. **A state machine shows the screen for each state** when the state changes what the user sees. Place its states on a grid.
11. **The page starts with a title.** The `h1` names the change and the place in 3 to 7 words: “Scheduling Sent Messages in PostBox”. It is not a sentence and not the goal. Put nothing above it: no “Plan · project” line. The level-1 claims tell what changes.

For a change with no visible behaviour, such as a refactor, the promises are guarantees: “The API returns the same results.”, “Each store has one owner.”

## Words

The exhibits are the plan. Words only name them.

**Write all prose in ASD-STE100 Simplified Technical English (STE). Use no other style.** This rule applies to claims, captions, pins, questions, options and notes.

- **Approved words only.** Use a word only if the STE dictionary approves it, and only with its approved meaning and part of speech. If you are not sure about a word, use the most common short word that has the same meaning.
- **Technical names and technical verbs are permitted.** Names from the code (`createScheduled()`, `scheduled_messages`), product names, UI labels and units are technical names. Verbs of the field (*compile*, *deploy*, *merge*, *render*) are technical verbs. Use the same name for the same thing each time.
- **Short sentences.** One topic for each sentence. An instruction has 20 words at most. A description has 25 words at most. A paragraph has 6 sentences at most.
- **Active voice.** Say who does what: “The worker claims the row.” Not “The row is claimed.”
- **Simple tenses.** Use the present, the past and the future: *sends*, *sent*, *will send*. Do not write *has sent* or *is sending*. Do not use an *-ing* word unless it is part of a technical name.
- **Instructions are commands.** “Run the migration.” Write one instruction in each sentence. Put the condition first: “If the claim fails, stop.”
- **`must` and `can`.** Use *must* for a rule and *can* for what is possible. Do not use *should*, *may* or *might*.
- **Noun groups of 3 words at most.** “The retry limit of the send worker.” Not “the send worker retry limit setting”.
- **Full grammar.** Keep *the*, *a* and *an*. Do not use contractions, idioms, metaphors or jokes.

| Do not write | Write |
|---|---|
| utilize, leverage | use |
| perform, carry out | do |
| ensure, verify, check (as a verb) | make sure |
| demonstrate, indicate | show |
| commence, begin · terminate | start · stop |
| obtain · provide | get · give |
| prior to · in order to | before · to |
| however · additionally | but · also |
| about 50 | approximately 50 |

These are not STE and stay as they are: the words of the user in a `doc-quote`, code, and the text on a UI mockup.

- A caption is one sentence: what to notice. A pin is a clause. An option's `<small>` is 12 words at most.
- No paragraph between a claim and its exhibit. If the exhibit needs explaining, pick a better exhibit.

The review command warns about some STE errors: common unapproved words, contractions, *has/have* tenses, the passive voice and long sentences. It does not know the full dictionary, so a clean run does not prove that the text is STE.

## Use the reader's response

The response starts with a verdict. **Approved** means: do what its `## Approved scope` says, with the reader's answers, and stop where it says. That section is your `doc-approves` text, returned word for word, so the reader approved exactly what they read. Approval requires a stated scope, an answer to every radio group, no selected options withdrawn by the author, and no edits or strikes. Work past the stop needs a new page or an approval in chat. Comments sent with an approval are notes; one that adds to the scope needs a confirmation in chat.

**Not approved** means feedback. Apply edits and strikes, answer the comments, and confirm new requests in chat before you take them into scope. Revise the page and share it again, or ask in chat if nothing on the page changes. The reader can also approve or waive the stop in chat.

An answered choice is the reader's decision even in feedback. If the work has a contract ledger, record there what the reader answered or approved, and cite the response file. A recommendation the reader did not choose and a comment's suggestion are not agreements.

**Revise the same `plan.html` across turns.** Start from the last page you shared. Update the affected claims and every exhibit that depends on them. Preserve the wording, order, and IDs of unaffected claims and decisions so earlier comments still point to the same work. The review command keeps the reader's choices in `plan.answers.json` beside the plan and restores them in the next round. The control `name` is the question's key and the option `value` is the answer's key: add options and reword labels freely, but give a new meaning a new key and never reuse an old one. Moving `data-rec` never changes an answer.

**Keep conflicts visible.** If the plan conflicts with a decision, keep the question and its key. A removed option stays selected and flagged. The reader can send feedback. Approval waits until you restore the option or the reader changes the selection. For example, if the reader chose 10 pins and a new constraint allows only 5, explain the constraint beside the limit. Never relabel 10 as 5.

**Mark only this revision.** Leave the first version unmarked. For each new version, replace the old marks. Use `<doc-claim revised>` for a new claim or one whose own text, exhibit, or decision changed. If you remove a subsection, mark its nearest remaining parent claim. The tree labels unchanged ancestors for you. Keep the marks if you share the same version again.

For example, if the reader picks alphabetical order, move *Train times* above *Trip checklist* in the mock. Update the sort rule and SQL to match. Mark both the mock's claim and the sort rule's claim. Leave the search scope unmarked. Share the revised page with the same review command when another decision needs the reader.

For an offline file or an explicitly requested hosted artifact, see the [pack command](references/blocks.md#packmjs).
