# Echelonify — website

Marketing site for Echelonify, an expert-led AI evaluation services company. The
site now has two distinct experiences:

- **`/` — the company homepage.** The problem with evaluating agents, what
  Echelonify does, four service capabilities, domains of expertise, the managed
  evaluation process, why Echelonify and an enterprise contact CTA.
- **`/experts` — the evaluator recruitment page.** The work, how it works, a
  synthetic sample task, compensation, FAQ and an application form.

Routing is path-based in `src/App.tsx`: `/experts` renders the recruitment page
and every other path renders the homepage. Both are composed from the same
section components, and the nav and footer adapt per page.

All copy, rates and section data live in `src/content.ts`; pages are assembled
in `src/pages/Home.tsx` and `src/pages/ExpertsPage.tsx`.

## The sample task

The demonstration on the evaluator page is entirely fictional and independently
written for this site. It uses an invented insurer (Cedarline), an invented
policyholder and synthetic tool calls, criteria and review notes. It is not
derived from, and does not represent, any client engagement.

## Development

```bash
bun install
bun run dev        # vite dev server (binds 0.0.0.0 by default)
bun run typecheck
bun run test
bun run build
```

The sites build uses Vite 8, which requires Node 20 or newer.
