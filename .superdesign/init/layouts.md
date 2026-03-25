# Shared Layout Components

This project does not use separate layout components. Layout is composed directly inside [`index.html`](F:\Work\Test\courtroom-multi-ai-demo\index.html).

## Layout Structure

- `.shell`: two-column app shell
  - left column: sticky control panel
  - right column: content panel
- `.content-panel`: contains summary area and main courtroom layout
- `.summary`: top-level briefing cards
- `.court-layout`: split layout for main live stage and prompt inspector
  - left: `.timeline`
  - right: `.inspector-card`

## Sticky Regions

- `.control-panel`: sticky input and controls
- `.inspector-card`: sticky prompt/context inspector

## Notes

- Mobile collapses into a single column
- The current page behaves like a learning workspace, not a consumer product page
