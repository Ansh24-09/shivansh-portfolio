# Shivansh Tripathi's portfolio

A dark portfolio site that reacts to the visitor's cursor, touch, scroll and phone tilt, with a working demo for each project.

Built with Next.js, TypeScript, Tailwind CSS, Motion and three.js. Every page is static.

```bash
npm install
npm run dev        # http://localhost:3000
npm test           # demo logic and tilt maths
npm run lint
npm run typecheck
npm run build
```

## Where things are

| Path | What it holds |
|---|---|
| `content/projects.ts` | All the words and numbers. Edit this to change the site. |
| `app/` | Home page, one page per project, styles and the share image |
| `components/` | Page sections |
| `demos/` | One folder per project demo. The logic is kept apart from the React code and has tests. |
| `lib/motion-input.ts` | Turns mouse, touch and tilt into one position that every effect reads |
| `lib/field.ts` | The 3D bars on the home page |

To add a project, add an entry in `content/projects.ts` and a demo in `components/Demo.tsx`.

Visitors who ask their system for reduced motion get a still version.
