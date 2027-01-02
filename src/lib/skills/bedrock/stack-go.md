---
id: stack-go
name: Go Stack Conventions
category: stack
description: Conventions for Go code in repositories with go.mod. Covers errors, context, goroutine ownership, tests, and lint. Injected only when the repo shows Go.
triggers: go, golang, go.mod, goroutine, golangci-lint, go test
---

# Stack: Go

Apply these conventions to any Go code you write or review in this repo.

## Rules

1. Run gofmt, go vet ./..., and golangci-lint run before declaring done. Fix every reported issue.
2. Keep interfaces small (one to three methods) and define them in the package that consumes them.
3. Make context.Context the first parameter of any function that does I/O or can block. Honor cancellation and deadlines.
4. Wrap errors with context using fmt.Errorf and %w. Check them with errors.Is and errors.As. Never discard an error silently.
5. Give every goroutine an owner that waits for it or cancels it. No fire-and-forget goroutines.
6. Close channels only on the sending side. Guard shared state with one mechanism: a mutex or channels, not both.
7. Write table-driven tests. Run go test -race ./... whenever code touches goroutines or shared state.
8. Use generics only where they remove real duplication. Prefer concrete types otherwise.
9. Keep packages cohesive. Put non-exported code under internal/ and avoid catch-all util packages.
10. Call defer Close right after a successful open. For writers, check the error returned by Close.

## Output

- gofmt-clean code and tests that pass go test (with -race for concurrent code).
- A one-line note listing the commands run and their results.

## Never

- Use panic for expected errors.
- Ignore an error with _ on an I/O path.
- Add global mutable state without a mutex.
- Leak goroutines or channels that nothing reads or closes.
- Use interface{} or any where a concrete type or generic works.
- Put side effects in init().

## Sources

- skills/golang-pro/SKILL.md, with references concurrency, interfaces, generics, testing, project-structure: MIT (author Jeffallan).
- Distilled into this file during the persona rewrite.
