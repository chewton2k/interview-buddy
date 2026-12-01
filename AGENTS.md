# Agent instructions

## Where to work

- Work directly in this folder on the `main` branch. Do not create git worktrees or other branches.
- The global `interview-buddy` command is linked (`npm link`) to this folder, so it runs whatever is here.

## After every change

1. Run the test files the change touches: `node --test --test-concurrency=2 test/<file>.test.js`. Leave the full suite to CI.
2. Commit on `main`.
3. Push to `main`: `git push origin main`.
4. Rebuild the page: `npm run build`. The app serves `dist/`, so the `interview-buddy` command shows UI changes only after this.
5. Tell the user to restart `interview-buddy` if it is running.
