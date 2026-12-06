# Loading Rules Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans. Steps use checkbox syntax.

**Goal:** Add configurable loading checks, dismissible alerts and issue notes to the existing workbench.

**Architecture:** Keep rule evaluation in the domain and persist project settings with the existing plan. Reuse the Checks tab, selection and committed placement events.

**Tech Stack:** React, TypeScript, Vite, Vitest.

**Spec:** Approved minimal-change design in the conversation.

## Global Constraints

Preserve existing desktop and mobile navigation and canvas layout. Keep English and Chinese labels. Keep team assignments and outbound messaging outside this increment.

## Tasks

- [ ] Add optional project rule settings in `src/domain/types.ts` and validate them in the existing plan import and storage path. Use explicit SKU matching for the deck rule. Preserve old plans and the existing balance target behavior.
- [ ] Add a domain evaluator for committed placements. Report configured deck-only goods above deck, balance above the configured target, and unknown lower-pack capacity as needing confirmation. Verify legacy plans, unplaced packs, exact threshold boundaries, and unknown weight or capacity.
- [ ] Extend `src/features/checks/ChecksPanel.tsx` with collapsed rule settings and per-issue notes persisted with the project and associated cargo IDs. Preserve notes across alert dismissal and reload.
- [ ] Wire the independent dismissible alert in `src/App.tsx` to newly triggered checks after placement commits. Reuse cargo location. Verify identical violations do not repeatedly interrupt dragging, while dismissal leaves the check visible.
- [ ] Run `npm run check` and `npm run build:team`. Verify desktop and narrow viewport flows with a sample mesh pack, including persistence, reopening Checks and resolving the alert.
