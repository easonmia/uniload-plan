# Team pilot deployment and member access verification

Verified on 9–10 December 2026 (New Zealand time) in the isolated `uniload-team-pilot` Cloudflare Worker, D1 database and Access application. The existing public `uniload-plan` site was outside this verification.

## Observed results

| Check | Evidence | Result |
| --- | --- | --- |
| Manual deployment from the pilot branch | Both verify and deploy jobs succeeded in [GitHub Actions run #2](https://github.com/easonmia/uniload-plan/actions/runs/48274284918); the verification summary reported 31 test files and 111 passing tests | Passed |
| Existing pilot member | Signed in through Cloudflare Access and reached the team loading workspace | Passed |
| Additional email | An email-specific Allow policy was attached to the pilot Access application while the existing account-members policy remained | Passed |
| Email sign-in | One-time PIN was configured; the additional email reached the team page after email verification | Passed |
| Application membership | After the additional email was included in the encrypted Worker `TEAM_ROSTER` and the version deployed, it could enter the team workspace | Passed |

Before the roster update, the UI displayed “Could not reach the team service.” This is a generic message for a failed session request and alone does **not** establish a network outage. Access was restored after the roster update. Real email addresses, PINs, tokens and secret values are intentionally absent from this document.

## Repeatable member onboarding

1. In Zero Trust → Access controls → Applications → `uniload-team-pilot`, attach an **Allow / Include / Emails** policy for the exact test addresses. Do not invite a test user to administer the Cloudflare account.
2. Confirm **One-time PIN** exists under Integrations → Identity providers and is enabled under this application's **Login methods**. Preserve the existing administrator sign-in method.
3. In Workers & Pages → `uniload-team-pilot` → Settings → Runtime variables and secrets, rotate `TEAM_ROSTER`. Because the secret cannot be read back, enter the **complete** roster, retaining all existing members. Use lowercase emails, `planner` or `driver` roles, and the same `company` for members of one team. Deploy the updated version.
4. Have the new member sign in with their own email and PIN. Never share the PIN or store it in a ticket.

Example format using fictional addresses:

```json
{
  "planner@example.test": { "company": "demo", "role": "planner" },
  "driver@example.test": { "company": "demo", "role": "driver" }
}
```

## Still to verify

- Two distinct accounts on different devices can see the same fictional workspace after saving and reloading.
- A stale concurrent save is rejected without overwriting the newer version.
- A `driver` can view published manifests but cannot edit the plan.
- Fictional D1 data survives redeployment, and anonymous requests remain blocked by Access.

Do not treat this pilot as ready for real customer orders until these checks are complete. Record the date, actions, expected result and observed result for each check.
