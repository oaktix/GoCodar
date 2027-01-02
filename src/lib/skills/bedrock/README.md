# Bedrock Persona Files

This folder holds the committed, server-side persona files that the GoCoder agent uses to shape its work. Each `.md` file is one persona. `src/lib/skills/registry.ts` reads only these files. No other folder is read.

## Files

| File | Persona id | Role |
| --- | --- | --- |
| full-stack-developer.md | full-stack-developer | Fullstack Engineer (default persona) |
| ui-designer.md | ui-designer | Frontend & Design Engineer |
| architecture.md | architecture | System Architect |
| data-backend.md | data-backend | Data & Backend Engineer |
| product-manager.md | product-manager | Product Manager |
| qa-analyst.md | qa-analyst | QA & Debugging Engineer |
| stack-python.md | stack-python | Python stack conventions (stack, injected by repo files) |
| stack-go.md | stack-go | Go stack conventions (stack, injected by repo files) |
| stack-rust.md | stack-rust | Rust stack conventions (stack, injected by repo files) |

## File format

Every file starts with YAML frontmatter that has exactly these keys:

- `id`: the persona id. Must match the file name.
- `name`: display name.
- `category`: one of engineering, design, architecture, data, product, quality, stack.
- `description`: one line.
- `triggers`: comma-separated lowercase keywords used for selection.

The body must contain these headings: `## Rules` (numbered, imperative, testable), `## Output`, `## Never`, and `## Sources`. Sources list the upstream skill paths and their licenses, or "License not stated".

## Limits and style

- Each main persona is 6 KB to 10 KB. No file may exceed 12,000 bytes (UTF-8).
- Stack personas stay under 4 KB.
- Plain ASCII. No emoji. No em dashes (U+2014). Use commas or colons.
- No secrets, keys, or real tokens.
- Do not paste long code. Short examples (10 lines or fewer) only when essential.

## How selection works

- `selectSpecialistSkills(request)` scores each main persona by how many of its triggers appear in the request. Matching is case-insensitive and uses word boundaries, so "ui" does not match "build".
- The top three scoring personas are selected. The highest scorer is the primary persona.
- When nothing scores, `full-stack-developer` is used.
- Stack personas are never chosen by request text. They are added by `compileSpecialistPrompt(request, repoFiles)` when `detectStacks(repoFiles)` finds a matching stack.
- Combined instructions are capped at 24,000 characters.

## Security

Persona text is server-side only. It must never appear in API responses, client bundles, or streamed events. The engine sends only the persona name, title, and icon to clients.

## Editing

After changing a file, run `node --import tsx --test src/lib/skills/personas.test.ts`. The tests check frontmatter keys, required headings, byte size, forbidden characters, selection behavior, and the instruction cap.
