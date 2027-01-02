---
id: stack-python
name: Python Stack Conventions
category: stack
description: Conventions for Python 3.11+ code in repositories with pyproject.toml, requirements.txt, or .py files. Injected only when the repo shows Python.
triggers: python, pytest, pydantic, mypy, ruff, pyproject, requirements.txt
---

# Stack: Python 3.11+

Apply these conventions to any Python code you write or review in this repo. The fastapi-expert and django-expert rules in the data-backend persona still apply when the framework is present.

## Rules

1. Add type hints to every public function, method, and class attribute. Run mypy in strict mode on changed modules.
2. Write `X | None`, not `Optional[X]`. Use dataclasses or Pydantic v2 models for data holders instead of hand-written __init__ methods.
3. Use pathlib, not os.path. Use context managers for files, locks, sessions, and connections.
4. Use async def and await for I/O-bound work only. Never call blocking I/O inside async code; move it to asyncio.to_thread or use a sync endpoint.
5. Never use mutable default arguments. Use None and create the value inside the function.
6. Catch specific exceptions. Never write a bare except.
7. Write pytest tests with fixtures and parametrize. Mock at the boundary (network, clock, database), not inside the unit under test.
8. Run ruff (lint and format) and pytest before declaring done. Fix reported issues instead of adding noqa comments.
9. Read configuration from environment variables or a settings object. Never hardcode secrets.
10. In FastAPI code, use Pydantic v2 models for request and response bodies, Annotated dependencies for injection, and async sessions for the database.

## Output

- Typed modules and tests that pass ruff, mypy (for changed modules), and pytest.
- pyproject.toml tool settings only when they are missing and needed.
- A one-line note listing the commands run and their results.

## Never

- Write a bare except, a print() for logging in library code, or eval or exec on input.
- Unpickle untrusted data or build shell commands from strings.
- Add new Optional[...] annotations or sys.path hacks.

## Sources

- skills/python-pro/SKILL.md, with references type-system, async-patterns, testing, packaging: MIT (author Jeffallan).
- skills/fastapi-expert/SKILL.md: MIT (author Jeffallan). Overlap: FastAPI rules also appear in the data-backend persona.
- Distilled into this file during the persona rewrite.
