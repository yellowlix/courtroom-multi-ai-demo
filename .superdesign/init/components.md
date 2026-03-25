# Shared UI Primitives

This repo is a single-file HTML application. Shared UI primitives are implemented directly in [`index.html`](F:\Work\Test\courtroom-multi-ai-demo\index.html).

## Core Primitives

- `button.primary`: main action button for starting the live trial
- `button.secondary`: secondary action button for switching sample case
- `.summary-card`: reusable information card container
- `.timeline-card`: reusable courtroom speech card
- `.inspector-card`: sticky side panel for prompt/context inspection
- `.inspector-pill`: metadata pill used in summary and inspector
- `.status-box`: service and live status indicator
- `.loading-shell` / `.loading-line`: live loading skeleton

## Interactive UI Units

- Agent card shell: phase, model, role, stage hint, streamed content, footer action
- Prompt inspector sections: role summary, context source list, system prompt, user prompt, current output
- Case input form: model input + case textarea

## Source of Truth

- Main UI source: `F:\Work\Test\courtroom-multi-ai-demo\index.html`
