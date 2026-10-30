# Status dashboard (status-dashboard)

> Lead with the one decision that cannot wait, then the figures, a ranked attention list, the next dates and who did what.

Pattern. Maturity: preview. Introduced: 1.0.0. Module: app.

## Use when

Task counts, progress and what needs attention sit together on one overview page.

## Use instead

- `progress` when you track a single task, not a whole day of work.
- `stats` when you need only a few figures, not the whole overview.

## Where it lives

The first screen of the agent portal: the one decision waiting, then open deals and showings today, the ranked list of what is overdue, the next dates and what happened since yesterday.

## What it balances

- The one decision that cannot wait must come before the numbers.
- Figures must come from the records and say when they were computed, never be typed in.
- Empty, first-day, loading and failed views are all real and each needs a design.

## Contains

`stats`, `review`, `activity`, `skeleton`, `empty`, `status`, `identity`, `sheet`

## When not to use it

- For a public page: dashboards are for signed-in people with their own data.
- When there is nothing to decide: a plain list of figures needs less.
- As a place for charts alone: use charts, where the data is the point.

## Components

- `review`
- `stats`
- `status`
- `activity`
- `panel`
- `empty`
- `skeleton`
- `segmented`

## States

- today
- all-clear
- first-day
- loading
- error
- approved
- rejected

## Requirements

- Lead with the hero action: the drafted work, what it changes (u-diff) and a review bar (u-review) whose Approve, Edit and Reject each state their effect. On a phone it comes first too.
- Deciding the hero collapses it into the activity as one entry ("You approved"), ticks the review count down and shows a calm "Nothing needs you" panel; Undo, offered by the review toast, puts it all back. Only opacity animates, and not under reduced motion.
- Figures are u-stats, each with a unit and an "as of" time, and are computed from the records (site/data/draftline.mjs deriveMetrics), never typed in.
- Rank what needs attention and give each item its due date as a ledger tag. Show the next three dates as a calendar and the activity with u-provenance and an actor marker.
- Every state has a view: empty (all clear), first day (a setup checklist and zero values), loading (busy stats and a skeleton) and error (a retry and the last updated time).
- Replace example copy and persistence with application-owned data and policy.

## Customization

- Content
- Data bindings
- Composition using documented components

## Dependencies

- design.css
- behaviors/core.js
- behaviors/toast.js
- behaviors/review.js
- behaviors/sheet.js
- UniformInteractions.mount(document)

## Limitations

- Example controllers are examples; the kit does not send, apply or undo anything: the page's uniform:review listener does.

## Classes

- `u-page-header`
- `u-page-title`
- `u-dot`
- `u-lede`
- `u-dashboard`
- `u-panel`
- `u-panel--warning`
- `u-hero-action`
- `u-hero-action__head`
- `u-section-heading`
- `u-hero-action__message`
- `u-hero-action__to`
- `u-hero-action__subject`
- `u-provenance`
- `u-provenance__who`
- `u-provenance__time`
- `u-diff`
- `u-diff__field`
- `u-diff__name`
- `u-diff__before`
- `u-diff__del`
- `u-sr`
- `u-diff__after`
- `u-diff__ins`
- `u-review`
- `u-review__title`
- `u-review__actions`
- `u-review__action`
- `u-button`
- `u-review__effect`
- `u-button--quiet`
- `u-button--danger`
- `u-review__status`
- `u-panel--success`
- `u-stats`
- `u-stat`
- `u-stat__note`
- `u-columns`
- `u-dashboard__queue`
- `u-dashboard__item`
- `u-hint`
- `u-tag`
- `u-tag--warn`
- `u-tag--info`
- `u-dashboard__calendar`
- `u-dashboard__date`
- `u-activity`
- `u-dashboard__entry`
- `u-avatar`
- `u-dashboard__actor`
- `u-dashboard__actor--agent`
- `u-dashboard__setup`
- `u-stack`
- `u-skeleton`
- `u-skeleton--block`
- `u-skeleton--text`
- `u-empty`
- `u-empty--failure`
- `u-heading`
- `u-dashboard__footer`
- `u-segmented`
- `u-segmented__track`
- `u-segmented__option`
- `u-segmented__input`
- `u-segmented__label`
- `u-provenance__source`
- `u-sheet`
- `u-overlay__header`
- `u-overlay__title`
- `u-field`
- `u-overlay__footer`

## Markup

```html
<div class="u-page-header">
  <div>
    <h1 class="u-page-title">Today at Draftline<span class="u-dot" aria-hidden="true"></span></h1>
    <p class="u-lede">Monday, November 2. What needs you, what is moving and what is next.</p>
  </div>
</div>
<div class="u-dashboard" data-u-dashboard>
  <section
    class="u-panel u-panel--warning u-hero-action"
    id="hero"
    data-u-views="today"
    aria-labelledby="hero-title"
  >
    <div class="u-hero-action__head">
      <h2 class="u-section-heading" id="hero-title">
        Counter on The Northfield Brick Bungalow expires in 3 hours
      </h2>
      <p>The assistant drafted the reply.</p>
    </div>
    <div class="u-hero-action__message" role="group" aria-label="The drafted email">
      <p class="u-hero-action__to">To Tobias Merrifield</p>
      <p class="u-hero-action__subject">Counter at $638,000 for The Northfield Brick Bungalow</p>
      <p id="email-body">
        Hello Tobias, thank you for your offer of $625,000. The sellers would like to counter at $638,000,
        with a closing date of November 25 and the inspection completed within five days. Let us know and we
        will prepare the paperwork.
      </p>
      <p class="u-provenance" data-u-source="agent" id="email-provenance">
        <span class="u-provenance__who">Drafted by assistant</span>
        <time class="u-provenance__time" datetime="2026-11-02T08:40:00Z">Nov 2, 8:40 AM UTC</time>
      </p>
    </div>
    <div class="u-diff" role="group" aria-label="What this reply changes">
      <div class="u-diff__field">
        <p class="u-diff__name">Price</p>
        <p class="u-diff__before">
          <del class="u-diff__del"><span class="u-sr">Removed: </span>$625,000 offer</del>
        </p>
        <p class="u-diff__after">
          <ins class="u-diff__ins"><span class="u-sr">Added: </span>$638,000 counter</ins>
        </p>
      </div>
    </div>
    <div
      class="u-review"
      id="hero-review"
      aria-labelledby="hero-review-title"
      data-u-undo="10000"
      data-u-applied="Approved. The email waits 10 seconds before it sends, so you can undo it."
    >
      <h3 class="u-review__title" id="hero-review-title">Send this reply?</h3>
      <div class="u-review__actions" role="group" aria-label="Review actions">
        <div class="u-review__action">
          <button type="button" class="u-button" data-u-review="approve" aria-describedby="hero-approve">
            Approve
          </button>
          <p class="u-review__effect" id="hero-approve">
            Approve: sends the email to Tobias Merrifield after 10 seconds
          </p>
        </div>
        <div class="u-review__action">
          <button
            type="button"
            class="u-button u-button--quiet"
            data-u-review="edit"
            aria-describedby="hero-edit"
          >
            Edit
          </button>
          <p class="u-review__effect" id="hero-edit">Edit: opens the draft; nothing is sent</p>
        </div>
        <div class="u-review__action">
          <button
            type="button"
            class="u-button u-button--danger"
            data-u-review="reject"
            aria-describedby="hero-reject"
          >
            Reject
          </button>
          <p class="u-review__effect" id="hero-reject">Reject: discards the draft; nothing is sent</p>
        </div>
      </div>
      <p class="u-review__status" role="status"></p>
    </div>
  </section>

  <section
    class="u-panel u-panel--success u-hero-action"
    id="all-clear"
    data-u-views="clear"
    aria-labelledby="all-clear-title"
    hidden
  >
    <h2 class="u-section-heading" id="all-clear-title" tabindex="-1">Nothing needs you</h2>
    <p>Every reply and review is handled. The next one, the Northfield disclosure, is due Nov 5.</p>
  </section>

  <dl class="u-stats" id="kpis" data-u-views="today clear" aria-label="Where things stand">
    <div class="u-stat">
      <dt>Pipeline</dt>
      <dd id="kpi-pipeline">$3,088,000</dd>
      <dd class="u-stat__note">USD, 4 open deals · as of Nov 2, 9:00 AM UTC</dd>
    </div>
    <div class="u-stat">
      <dt>Closings in 30 days</dt>
      <dd id="kpi-closings">2 closings</dd>
      <dd class="u-stat__note">Nov 20 and Nov 25 · as of Nov 2, 9:00 AM UTC</dd>
    </div>
    <div class="u-stat">
      <dt>Commission pending</dt>
      <dd id="kpi-commission">$31,765</dd>
      <dd class="u-stat__note">USD, at closing · as of Nov 2, 9:00 AM UTC</dd>
    </div>
    <div class="u-stat">
      <dt>Needs review</dt>
      <dd id="kpi-review"><span data-u-review-count>3</span> items</dd>
      <dd class="u-stat__note">Drafts and documents · as of Nov 2, 9:00 AM UTC</dd>
    </div>
  </dl>

  <dl class="u-stats" id="kpis-first" data-u-views="first" aria-label="Where things stand" hidden>
    <div class="u-stat">
      <dt>Pipeline</dt>
      <dd data-u-state="zero"><span aria-hidden="true">$0</span><span class="u-sr">$0, none</span></dd>
      <dd class="u-stat__note">USD, no open deals yet</dd>
    </div>
    <div class="u-stat">
      <dt>Closings in 30 days</dt>
      <dd data-u-state="zero"><span aria-hidden="true">0</span><span class="u-sr">0, none</span></dd>
      <dd class="u-stat__note">Nothing scheduled</dd>
    </div>
    <div class="u-stat">
      <dt>Commission pending</dt>
      <dd data-u-state="zero"><span aria-hidden="true">$0</span><span class="u-sr">$0, none</span></dd>
      <dd class="u-stat__note">USD, nothing at closing yet</dd>
    </div>
    <div class="u-stat">
      <dt>Needs review</dt>
      <dd data-u-state="zero"><span aria-hidden="true">0</span><span class="u-sr">0, none</span></dd>
      <dd class="u-stat__note">Nothing waiting</dd>
    </div>
  </dl>

  <dl class="u-stats" id="kpis-loading" data-u-views="loading" aria-label="Where things stand" hidden>
    <div class="u-stat" aria-busy="true">
      <dt>Pipeline</dt>
      <dd>Loading</dd>
    </div>
    <div class="u-stat" aria-busy="true">
      <dt>Closings in 30 days</dt>
      <dd>Loading</dd>
    </div>
    <div class="u-stat" aria-busy="true">
      <dt>Commission pending</dt>
      <dd>Loading</dd>
    </div>
    <div class="u-stat" aria-busy="true">
      <dt>Needs review</dt>
      <dd>Loading</dd>
    </div>
  </dl>

  <div class="u-columns" data-u-views="today clear">
    <section class="u-panel" aria-labelledby="attention-title">
      <h2 class="u-section-heading" id="attention-title">Needs attention</h2>
      <ol class="u-dashboard__queue">
        <li>
          <div>
            <p class="u-dashboard__item">Sign the disclosure</p>
            <p class="u-hint">The Northfield Brick Bungalow · a signature is missing</p>
          </div>
          <span class="u-tag u-tag--warn">Due Nov 5</span>
        </li>
        <li>
          <div>
            <p class="u-dashboard__item">Review the inspection report</p>
            <p class="u-hint">The Lakeshore Mid-Rise Residence · in review</p>
          </div>
          <span class="u-tag u-tag--warn">Due Nov 6</span>
        </li>
        <li>
          <div>
            <p class="u-dashboard__item">Order the inspection report</p>
            <p class="u-hint">The Northfield Brick Bungalow · needed</p>
          </div>
          <span class="u-tag u-tag--info">Due Nov 7</span>
        </li>
        <li>
          <div>
            <p class="u-dashboard__item">Collect the pre-approval letter</p>
            <p class="u-hint">The Charcoal &amp; Brick Rowhouse · needed</p>
          </div>
          <span class="u-tag u-tag--info">Due Nov 14</span>
        </li>
      </ol>
    </section>
    <section class="u-panel" aria-labelledby="calendar-title">
      <h2 class="u-section-heading" id="calendar-title">Closing calendar</h2>
      <ol class="u-dashboard__calendar">
        <li>
          <time class="u-dashboard__date" datetime="2026-11-07"><span>Nov</span><strong>7</strong></time>
          <div>
            <p class="u-dashboard__item">Inspection due</p>
            <p class="u-hint">The Northfield Brick Bungalow</p>
          </div>
        </li>
        <li>
          <time class="u-dashboard__date" datetime="2026-11-20"><span>Nov</span><strong>20</strong></time>
          <div>
            <p class="u-dashboard__item">Closing</p>
            <p class="u-hint">The Lakeshore Mid-Rise Residence</p>
          </div>
        </li>
        <li>
          <time class="u-dashboard__date" datetime="2026-11-25"><span>Nov</span><strong>25</strong></time>
          <div>
            <p class="u-dashboard__item">Closing</p>
            <p class="u-hint">The Northfield Brick Bungalow</p>
          </div>
        </li>
      </ol>
    </section>
  </div>

  <section class="u-panel" id="activity" data-u-views="today clear" aria-labelledby="activity-title">
    <h2 class="u-section-heading" id="activity-title">Activity</h2>
    <ul class="u-activity" id="timeline">
      <li>
        <div class="u-dashboard__entry">
          <span class="u-avatar u-dashboard__actor u-dashboard__actor--agent" aria-hidden="true">DA</span>
          <div>
            <p>Drafted the counter email for The Northfield Brick Bungalow</p>
            <p class="u-provenance" data-u-source="agent">
              <span class="u-provenance__who">Drafted by assistant</span>
              <time class="u-provenance__time" datetime="2026-11-02T08:40:00Z">Nov 2, 8:40 AM UTC</time>
            </p>
          </div>
        </div>
      </li>
      <li>
        <div class="u-dashboard__entry">
          <span class="u-avatar u-dashboard__actor" aria-hidden="true">RA</span>
          <div>
            <p>Approved the disclosure for The Lakeshore Mid-Rise Residence</p>
            <p class="u-provenance" data-u-source="you">
              <span class="u-provenance__who">You approved</span>
              <time class="u-provenance__time" datetime="2026-11-02T07:55:00Z">Nov 2, 7:55 AM UTC</time>
            </p>
          </div>
        </div>
      </li>
      <li>
        <div class="u-dashboard__entry">
          <span class="u-avatar u-dashboard__actor" aria-hidden="true">DF</span>
          <div>
            <p>Uploaded the closing statement draft for The Lakeshore Mid-Rise Residence</p>
            <p class="u-provenance">
              <span class="u-provenance__who">Uploaded by Desmond Fairweather</span>
              <time class="u-provenance__time" datetime="2026-11-01T16:20:00Z">Nov 1, 4:20 PM UTC</time>
            </p>
          </div>
        </div>
      </li>
      <li>
        <div class="u-dashboard__entry">
          <span class="u-avatar u-dashboard__actor u-dashboard__actor--agent" aria-hidden="true">DA</span>
          <div>
            <p>Drafted the listing description for The Cedar &amp; Glass Courtyard Residence</p>
            <p class="u-provenance" data-u-source="agent">
              <span class="u-provenance__who">Drafted by assistant</span>
              <time class="u-provenance__time" datetime="2026-10-31T10:30:00Z">Oct 31, 10:30 AM UTC</time>
            </p>
          </div>
        </div>
      </li>
      <li>
        <div class="u-dashboard__entry">
          <span class="u-avatar u-dashboard__actor" aria-hidden="true">IT</span>
          <div>
            <p>Recorded the sellers' counter at $638,000</p>
            <p class="u-provenance">
              <span class="u-provenance__who">Recorded by Imogen Tallowby</span>
              <time class="u-provenance__time" datetime="2026-10-30T11:05:00Z">Oct 30, 11:05 AM UTC</time>
            </p>
          </div>
        </div>
      </li>
    </ul>
  </section>

  <section class="u-panel" id="first-day" data-u-views="first" aria-labelledby="first-day-title" hidden>
    <h2 class="u-section-heading" id="first-day-title">Set up Draftline</h2>
    <p class="u-hint">Three steps, then this page fills in on its own.</p>
    <ol class="u-dashboard__setup">
      <li>
        <a href="workspace.html">Add your first listing</a>
        <span class="u-tag">Not started</span>
      </li>
      <li>
        <a href="workspace.html">Invite your agents</a>
        <span class="u-tag">Not started</span>
      </li>
      <li>
        <a href="workspace.html">Connect email so the assistant can draft replies</a>
        <span class="u-tag">Not started</span>
      </li>
    </ol>
  </section>

  <section class="u-panel" id="loading" data-u-views="loading" aria-busy="true" hidden>
    <h2 class="u-section-heading">Today's work</h2>
    <p class="u-hint" role="status">Loading what needs you…</p>
    <div class="u-stack" aria-hidden="true">
      <div class="u-skeleton u-skeleton--block"></div>
      <div class="u-skeleton u-skeleton--text"><span></span><span></span><span></span></div>
    </div>
  </section>

  <div class="u-empty u-empty--failure" id="failed" data-u-views="error" hidden>
    <h2 class="u-heading" tabindex="-1">Today's work could not be loaded</h2>
    <p>Nothing was changed. Last updated Nov 2, 9:00 AM UTC.</p>
    <button class="u-button" type="button" data-u-retry>Try again</button>
  </div>

  <footer class="u-dashboard__footer">
    <p class="u-hint">Example data.</p>
    <fieldset class="u-segmented" data-u-density="compact" data-u-state-switch hidden>
      <legend>State</legend>
      <div class="u-segmented__track">
        <label class="u-segmented__option"
          ><input class="u-segmented__input" type="radio" name="state" value="today" checked /><span
            class="u-segmented__label"
            >Today</span
          ></label
        >
        <label class="u-segmented__option"
          ><input class="u-segmented__input" type="radio" name="state" value="clear" /><span
            class="u-segmented__label"
            >All clear</span
          ></label
        >
        <label class="u-segmented__option"
          ><input class="u-segmented__input" type="radio" name="state" value="first" /><span
            class="u-segmented__label"
            >First day</span
          ></label
        >
        <label class="u-segmented__option"
          ><input class="u-segmented__input" type="radio" name="state" value="loading" /><span
            class="u-segmented__label"
            >Loading</span
          ></label
        >
        <label class="u-segmented__option"
          ><input class="u-segmented__input" type="radio" name="state" value="error" /><span
            class="u-segmented__label"
            >Error</span
          ></label
        >
      </div>
    </fieldset>
  </footer>

  <template id="entry-approved">
    <li>
      <div class="u-dashboard__entry">
        <span class="u-avatar u-dashboard__actor" aria-hidden="true">RA</span>
        <div>
          <p>Replied to Tobias Merrifield about The Northfield Brick Bungalow</p>
          <p class="u-provenance" data-u-source="you">
            <span class="u-provenance__who">You approved</span>
            <span class="u-provenance__source">sent 10:42</span>
          </p>
        </div>
      </div>
    </li>
  </template>
  <template id="entry-rejected">
    <li>
      <div class="u-dashboard__entry">
        <span class="u-avatar u-dashboard__actor" aria-hidden="true">RA</span>
        <div>
          <p>Discarded the counter email for The Northfield Brick Bungalow</p>
          <p class="u-provenance" data-u-source="you">
            <span class="u-provenance__who">You rejected</span>
            <span class="u-provenance__source">nothing sent</span>
          </p>
        </div>
      </div>
    </li>
  </template>

  <section class="u-sheet" id="edit-draft" aria-labelledby="edit-draft-title">
    <header class="u-overlay__header">
      <h2 class="u-overlay__title" id="edit-draft-title">Edit the reply</h2>
    </header>
    <div class="u-field">
      <label for="edit-body">Message to Tobias Merrifield</label>
      <textarea id="edit-body" rows="8"></textarea>
    </div>
    <footer class="u-overlay__footer">
      <button type="button" class="u-button u-button--quiet" data-u-sheet-close hidden>Cancel</button>
      <button type="button" class="u-button" data-u-save-draft data-u-sheet-close hidden>Save changes</button>
    </footer>
  </section>
</div>
```
