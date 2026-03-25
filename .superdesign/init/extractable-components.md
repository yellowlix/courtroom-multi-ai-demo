# Extractable Components

This repo is currently a single static page. Reusable components are conceptual rather than separated into standalone source files.

## Candidate Extractable Components

- `AgentCard`
  - responsibility: render one debate round on the live stage
  - likely props:
    - `phase`
    - `name`
    - `role`
    - `content`
    - `isStreaming`
    - `isSelected`
    - `isVerdict`

- `PromptInspector`
  - responsibility: render selected round metadata and prompt details
  - likely props:
    - `phase`
    - `model`
    - `contextCount`
    - `contextSources`
    - `systemPrompt`
    - `userPrompt`
    - `content`

- `SummaryCard`
  - responsibility: reusable briefing card

## Skip for Now

- Buttons and pills are too simple to extract
- Since there is no componentized frontend framework in use yet, extraction is optional
