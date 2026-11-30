---
name: wf08-wf09-dependency
description: "WF-08 dashboard work must wait for the separate WF-09 board backend and its API contract to be merged into main."
type: project
updated: 2026-11-05T13:06:31.401Z
---

The WF-08 dashboard/navigation depends on WF-09, which is implemented separately. The user explicitly requires WF-09 to be merged into main before WF-08 is executed; do not create duplicate board/workspace models, APIs, Inbox backend, or mock implementations. If the API contract is absent, document the dependency rather than inventing one. Why it matters: dashboard data and navigation must use the actual board API. Apply: resume WF-08 only after the board backend and contract are present in the project workspace.
