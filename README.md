This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Date Handling

The AI model extracts deadline wording, but it never produces a date. The application converts supported due-date phrases into ISO dates in `src/lib/dates.ts` using plain TypeScript code. This makes date resolution predictable and independent of the model.

The parser handles common phrases including weekdays, ordinal dates such as "the 30th", named dates such as "5 January", "tomorrow", and "end of month". It also accounts for fixed South African public holidays and weekends.

Date parsing is intentionally limited: other phrasing falls back to the date picker in the interface rather than being guessed.

## Today's Picks

The Today list uses a transparent score: overdue tasks rank highest, followed by tasks due today and tasks due soon. Priority adds to that score (high: 30 points, normal: 10, low: 0), so it can affect the final order. Each pick shows the reasons behind its score, such as how overdue it is, its priority, or whether it still needs an owner.

One limitation is that priority comes from the AI's estimate, and most tasks are marked normal, making it a weak ranking signal. A future improvement could let people set priority manually.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
