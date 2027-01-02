import React from 'react';
import Link from 'next/link';

export default function FAQPage() {
  const faqs = [
    {
      q: 'Do I need to know how to code to use GoCodar?',
      a: 'No. GoCodar is designed to be your very first contact with software creation. You explain what you want in plain language, and specialized AI agents write, test, and fix the code for you.',
    },
    {
      q: 'Can I work on existing coding projects or only create new ones?',
      a: 'You can do both! Start a brand-new project from scratch using natural language prompts, or connect any existing GitHub repository to edit files, fix bugs, and add new features.',
    },
    {
      q: 'What is BYOK (Bring Your Own Key)?',
      a: 'BYOK means you bring your own AI API credentials from providers like OpenRouter, OpenAI, Anthropic (Claude), or Google Gemini. Your keys are encrypted at rest on your device using AES-256-GCM encryption.',
    },
    {
      q: 'How does GoCodar handle compiler errors and broken builds?',
      a: 'GoCodar features an automated Build-Fix Loop. When code fails compilation or testing, the QA Specialist agent captures log tracebacks, diagnoses whether the issue is build/lint/test related, and fixes it automatically up to 10 retry iterations.',
    },
    {
      q: 'How does GoCodar remember my project rules across sessions?',
      a: 'GoCodar creates an internal `.agent/` directory inside your repository. It maintains six canonical files (MEMORY.md, REQUIREMENTS.md, ARCHITECTURE.md, DECISIONS.md, CONVENTIONS.md, and TASKS.md) to persist knowledge without polluting context windows.',
    },
    {
      q: 'Is my data secure?',
      a: 'Yes. Sensitive credentials are encrypted at rest. A pre-commit secret scanner checks for private keys and passwords before any Git operation or memory update can be performed.',
    },
  ];

  return (
    <div className="min-h-screen bg-canvas text-ink font-sans animate-fade-in-up">
      <section className="bg-canvas pt-28 pb-20 md:pb-24 px-6">
        <div className="max-w-[980px] mx-auto">
          <Link href="/" className="text-sm text-action hover:underline mb-6 inline-block font-normal">
            ← Back to Overview
          </Link>

          <h1 className="text-4xl sm:text-5xl font-semibold tracking-tight text-ink mb-6">
            Beginner Guide & Frequently Asked Questions
          </h1>

          <p className="text-lg text-ink-soft leading-relaxed text-pretty">
            Everything you need to know about starting your software development journey with GoCodar.
          </p>
        </div>
      </section>

      <section className="bg-parchment py-20 md:py-24 px-6">
        <div className="max-w-[980px] mx-auto bg-card border border-hairline rounded-lg px-6 divide-y divide-hairline">
          {faqs.map((f, i) => (
            <div key={i} className="py-8">
              <h2 className="text-xl font-semibold text-ink mb-3">{f.q}</h2>
              <p className="text-ink-soft leading-relaxed text-sm">{f.a}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
