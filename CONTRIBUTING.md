# Contributing

This project is meant to be forked, copied, and improved. Dealers, vendors, and independent builders are all welcome.

## Ways to help

- Open an issue with a bug, a confusing dealer-math assumption, or a missing inventory field.
- Fork the repo, swap in your own inventory adapter, and share what you learned.
- Send a pull request for a clearer README, a better OTD estimate, or a new provider.

## Local setup

```bash
cp .env.example .env.local
npm install
npm test
npm run dev
```

Please keep secrets out of commits. Sample data should stay realistic and clearly labeled.

## Pull requests

1. Keep changes focused and readable.
2. Add or update a test when you change pricing, matching, or the stage machine.
3. Describe the shopper or dealer impact in the PR, not only the code change.

By contributing, you agree that your work is licensed under the MIT License.
