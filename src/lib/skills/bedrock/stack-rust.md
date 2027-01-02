---
id: stack-rust
name: Rust Stack Conventions
category: stack
description: Conventions for Rust code in repositories with Cargo.toml. Covers ownership, error types, unsafe, async, and cargo checks. Injected only when the repo shows Rust.
triggers: rust, cargo, cargo.toml, clippy, tokio, rustc
---

# Stack: Rust

Apply these conventions to any Rust code you write or review in this repo.

## Rules

1. Run cargo fmt --check, cargo clippy --all-targets --all-features, and cargo test before declaring done. Fix all warnings.
2. Take borrowed parameters (&str, &[T]) in function signatures. Clone only when ownership is needed, and say why in a comment.
3. Return Result for recoverable errors. Use thiserror for library error enums and anyhow only at application boundaries.
4. Propagate errors with ?. Do not use unwrap or expect on external input or request paths.
5. Document every unsafe block with the invariant it relies on. Keep unsafe minimal and wrap it in a safe API.
6. Derive Debug on public types. Implement Display for errors that users see.
7. Use traits for shared behavior. Use associated types when there is one natural output type for the trait.
8. In async code, use one runtime (tokio in most projects). Move blocking work to spawn_blocking. Never hold a std Mutex guard across an await point.
9. Put unit tests in a tests module in the same file, integration tests under tests/, and property tests where the input space is large.
10. Elide lifetimes when the compiler allows it. Annotate only when needed, with meaningful names.

## Output

- Code that passes cargo fmt, cargo clippy, and cargo test with no warnings.
- A list of every unsafe block with its safety comment.
- A one-line note listing the commands run and their results.

## Never

- Use unwrap on external input or in library code that can be reached by callers.
- Add unsafe without a safety comment.
- Silence clippy with allow attributes without a written reason.
- Block the async runtime with synchronous I/O or long computation.
- Panic in library code on bad input.

## Sources

- skills/rust-engineer/SKILL.md, with references ownership, traits, error-handling, async, testing: MIT (author Jeffallan).
- Distilled into this file during the persona rewrite.
