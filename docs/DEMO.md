# Find My Bug demo

The screenshots in the README come from the current local app. No outputs are mocked. The demo uses built-in functions so it can run without Docker.

## Walk through it

1. Start the app using the [README](../README.md#run-locally). Leave **Array sorting** and **Example** selected.
2. Click **Find a failing case**. The second zero is missing. The function returns `[0]` for `[0, 0]`.
3. Choose **Replay** or select an input to inspect the expected and actual values at that step. On a phone, open **Show steps** first. Return to the last step and select **Why stop here?** to see the passing input `[0]`. This comparison appears only when the recorded attempts support it.
4. Choose **Get a hint**. Read the question about line 3, then try **Explain this line**.
5. Select **See a fix** to compare the code. Click **Check fix**. The working example passes the previous failure and 100 separate inputs. Passing these tests cannot guarantee correctness on every input.
6. Select **Review failure**, then **Your code** to try your own change. Drafts stay in the browser until reload. **Run my code** requires Docker and checks the final failure and the same set of 100 inputs. Replaying an intermediate step does not change the regression check.

## Refresh the screenshots

Install the frontend dependencies and Playwright Chromium as described in the README, then run from the repository root:

```sh
npm --prefix frontend run build
LAB_REFRESH_DEMOS=1 LAB_TEST_PORT=8876 npm --prefix frontend run test:e2e -- demo-images.spec.ts
```

If using an installed Google Chrome instead of Playwright Chromium, add `LAB_BROWSER_CHANNEL=chrome`. Choose a free port if 8876 is already in use. The capture starts its own local server and stops it afterward.

The capture checks the live results before saving four images.

- `images/workbench.png` shows the starting page at desktop width.
- `images/failure.png` shows the hint, the missing value and the reduction steps.
- `images/check-fix.png` shows the regression check and separate test count.
- `images/mobile.png` shows the failure at a 390-pixel viewport.

Review all four images after regeneration. Ordinary CI does not overwrite the screenshots.
