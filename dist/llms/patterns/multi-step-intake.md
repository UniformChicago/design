# Multi-step intake (multi-step-intake)

> Validate before advancing; retain values on Back; focus each new step heading; announce save failure.

Pattern. Maturity: preview. Introduced: 1.0.0. Module: app.

## Components

- `field`
- `select`
- `button`
- `progress`
- `panel`

## States

- initial
- invalid
- draft-saved
- review

## Requirements

- Validate before advancing; retain values on Back; focus each new step heading; announce save failure.
- Replace fixture copy and persistence with application-owned data and policy.
- Use data-u-stepper, data-u-step, data-u-next, data-u-back and data-u-step-count hooks. Listen to uniform:step-change to render a review and uniform:submit to send through application code.
- Mount one stepper per root; keep its data-u-step-list in that root. Application owns draft persistence and completion side effects.
- Without JavaScript the form shows every step on one page and submits normally with native validation; the stepper hides inactive steps, adds novalidate and sets data-u-ready only once mounted. Server-side validation is the documented no-JavaScript path: validate again on the server and re-render with errors.
- Never put hidden or novalidate in the markup. Controls and steps that need the script (Back, Save draft, the review step) carry data-u-needs-js (on any element: a button, a step, a route item), and buttons are also disabled: the stylesheet keeps them out of the page until the stepper has mounted, which then enables them. Put the final action label in the submit button markup so the page without scripts names what it does.
- Advancing a step is validated by the validation part, which checks only the shown step: a failed step shows the error summary, puts the Error: prefix on the page title and moves focus to the summary, exactly like a one-page form. Fields carry aria-invalid only while invalid and aria-describedby only while their error shows. The last step fires uniform:submit with detail.wait(promise), which keeps the submit button busy until the promise settles (set data-u-busy on the button for the status text); a rejection fires uniform:submit-error. Without wait() the browser submits the form.
- Give the form method="post": lead data must never land in a URL or a log. Without JavaScript the same POST is the path.

## Customization

- Content
- Data bindings
- Composition using documented components

## Dependencies

- design.css
- behaviors/core.js
- behaviors/validation.js
- behaviors/stepper.js
- format.js (fields marked data-u-number)
- UniformInteractions.mount(document)

## Limitations

- Fixture controllers are examples; application backend, authorization and regulatory rules are not supplied.
- Back, Save draft and the review step are unavailable, and not shown, without JavaScript.

## Classes

- `u-page-header`
- `u-tag`
- `u-page-title`
- `u-dot`
- `u-lede`
- `u-columns`
- `u-panel`
- `u-meta`
- `u-section-heading`
- `u-hint`
- `u-field`
- `u-select`
- `u-field__error`
- `u-facts`
- `u-facts--stacked`
- `u-form-footer`
- `u-button`
- `u-button--quiet`
- `u-actions`
- `u-stack`
- `u-step-list`

## Markup

```html
<div class="u-page-header">
  <div>
    <span class="u-tag">Preview · onboarding</span>
    <h1 class="u-page-title">Your next chapter starts here<span class="u-dot" aria-hidden="true"></span></h1>
    <p class="u-lede">Start with where you are. Build a plan you can come back to.</p>
  </div>
</div>
<div class="u-columns">
  <section class="u-panel">
    <form id="onboarding" data-u-stepper action="dashboard.html" method="post">
      <p class="u-meta" id="step-count" data-u-step-count>Two parts, shown on one page</p>
      <div data-u-step="0">
        <h2 class="u-section-heading" tabindex="-1">Your starting point</h2>
        <p class="u-hint">Choose a starting point for this sample plan.</p>
        <div class="u-field">
          <label for="stage">Where are you in your journey?</label
          ><span class="u-select"
            ><select id="stage" name="stage" required aria-describedby="stage-error">
              <option value="">Choose your current stage</option>
              <option>Exploring a first license</option>
              <option>Preparing an application</option>
              <option>Managing an existing license</option>
            </select></span
          ><span class="u-field__error" id="stage-error" hidden>Choose your current stage to continue.</span>
        </div>
        <div class="u-field">
          <label for="goal">Your next goal</label
          ><span class="u-select"
            ><select id="goal" name="goal">
              <option>Get organized</option>
              <option>Find a sponsoring firm</option>
              <option>Prepare for renewal</option>
            </select></span
          >
        </div>
      </div>
      <div data-u-step="1">
        <h2 class="u-section-heading" tabindex="-1">Make room for progress</h2>
        <p class="u-hint">Set a personal check-in. This is not a regulatory deadline.</p>
        <div class="u-field">
          <label for="checkin">Check-in date (optional)</label
          ><input id="checkin" name="checkin" type="date" />
        </div>
        <div class="u-field">
          <label for="notes">What would help you move forward? (optional)</label
          ><textarea
            id="notes"
            name="notes"
            rows="4"
            maxlength="500"
            placeholder="For example, gathering my education records"
          ></textarea>
        </div>
      </div>
      <div data-u-step="2" data-u-needs-js>
        <h2 class="u-section-heading" tabindex="-1">Your plan, at a glance</h2>
        <p class="u-hint">Review your choices before opening the sample dashboard.</p>
        <dl id="review" class="u-facts u-facts--stacked"></dl>
      </div>
      <div class="u-form-footer">
        <button type="button" class="u-button u-button--quiet" id="back" data-u-back data-u-needs-js disabled>
          Back
        </button>
        <div class="u-actions">
          <button type="button" class="u-button u-button--quiet" id="save" disabled data-u-needs-js>
            Save draft</button
          ><button
            type="submit"
            class="u-button"
            id="next"
            data-u-next
            data-u-final-label="Open dashboard"
            data-u-busy="Opening your dashboard…"
          >
            Open dashboard
          </button>
        </div>
      </div>
      <p id="form-status" class="u-hint" role="status"></p>
    </form>
    <noscript
      ><p class="u-hint">
        Without JavaScript the form is shown on one page and submits normally; required fields are checked by
        the browser. Back, Save draft and the review step need JavaScript, so they are not shown.
      </p></noscript
    >
  </section>
  <aside class="u-stack">
    <section class="u-panel">
      <h2 class="u-section-heading">Your route</h2>
      <ol class="u-step-list" data-u-step-list>
        <li>
          <span>Starting point<small>Your experience and next goal</small></span>
        </li>
        <li>
          <span>Personal check-in<small>A pace that works for you</small></span>
        </li>
        <li data-u-needs-js>
          <span>Review your plan<small>Everything in one place</small></span>
        </li>
      </ol>
    </section>
    <section class="u-panel">
      <h2 class="u-section-heading">One step at a time</h2>
      <p class="u-hint">
        A useful plan makes the next action clear, while keeping the bigger picture in view.
      </p>
      <p class="u-hint">Drafts stay in this browser session. Use only sample information.</p>
    </section>
  </aside>
</div>
```
