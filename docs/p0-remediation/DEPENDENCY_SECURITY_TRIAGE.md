# SkillBridge — Dependency Security Triage (P0)

**Date:** December 20, 2026  
**Scope:** Production dependencies only (`--omit=dev`) for root workspace and `functions/`.  
**Constraint:** No `npm audit fix --force`, no major framework upgrades, and no lockfile restructuring were performed during P0.

---

## Summary Counts

| Workspace | Command | Critical | High | Moderate | Low | Total | Changes Made |
|---|---|---|---|---|---|---|---|
| Root (`/`) | `npm audit --omit=dev --json` | 0 | 4 | 2 | 0 | **6** | None (all high/moderate require semver-major or are script-only) |
| Cloud Functions (`functions/`) | `npm --prefix functions audit --omit=dev --json` | 0 | 0 | 9 | 0 | **9** | None (8 require semver-major; 1 compatible patch documented) |

**Installed Key Versions:**
- Root: `firebase@12.19.0`, `@firebase/firestore@4.17.2`, `@grpc/grpc-js@1.9.16`, `glob@13.0.7`, `minimatch@10.2.6`
- Functions: `firebase-admin@12.7.0`, `firebase-functions@5.1.1`, `uuid@10.0.0`, `semver@7.8.5`

---

## Root Production Advisories (`npm audit --omit=dev`)

| Advisory ID | Package & Version | Severity | Dependency Path | Runtime Reachability | Exploitability | Compatible Fix | Regression Risk | Decision |
|---|---|---|---|---|---|---|---|---|
| **GHSA-m9gg-hp2v-232j** | `@grpc/grpc-js@1.9.16` (vulnerable `<1.13.6`) | High | `firebase@12.19.0 -> @firebase/firestore@4.17.2 -> @grpc/grpc-js@1.9.16` | **Not bundled in browser `dist/`** (confirmed zero `getAuthContext` / `grpc-js` matches across `dist/`). Applies only if `@firebase/firestore` Node gRPC client runs against untrusted TLS servers. | Low/None for browser SPA | None without `firebase@13.5.1` (`isSemVerMajor: true`) | High (major SDK upgrade across app + tests) | Defer to P2 scheduled `firebase` upgrade; compensating control: browser client uses WebChannel/HTTPS, not gRPC server. |
| **GHSA-f596-whhp-79r4** | `@grpc/grpc-js@1.9.16` (vulnerable `<1.13.6`) | Low | Same as above (cascades to `@firebase/firestore`, `@firebase/firestore-compat`, `firebase`) | Server-side gRPC error message leak only; app does not run a gRPC server. | None | Same (`firebase@13.5.1`, major) | High | Defer to P2. |
| *(transitive)* | `@firebase/firestore@4.17.2`, `@firebase/firestore-compat`, `firebase@12.19.0` | High | Transitive cascade from `@grpc/grpc-js` | Same as above. | Low/None | `firebase@13.5.1` (major) | High | Defer to P2. |
| **GHSA-qxr8-q827-836c** | `glob@13.0.7` (vulnerable `>=13.0.5 <=14.0.5`) | Moderate | Direct in `package.json` (`"glob": "^13.0.6"`) | **Not reachable in production app or `server.ts`**. Imported only in 4 offline maintenance scripts (`scripts/fix_all.mjs`, `scripts/remove_dark_classes.mjs`, `scripts/remove_dark_classes_safe.mjs`, `scripts/remove_theme_switcher.mjs`). | None at runtime | `glob@15.0.9` (`isSemVerMajor: true`) | Low (move to `devDependencies` in P2) | Defer to P2; move `glob` from `dependencies` to `devDependencies`. |
| **GHSA-c6wh-w8c3-cv3g** | `glob@13.0.7` (vulnerable `<=14.0.5`) | Moderate | Same as above | Offline maintenance scripts only. | None at runtime | `glob@15.0.9` (major) | Low | Defer to P2. |
| **GHSA-g3hv-75wg-m249** | `minimatch@10.2.6` (vulnerable `>=7.0.0 <11.0.1`) | Moderate | `glob@13.0.7 -> minimatch@10.2.6` | Offline maintenance scripts only. | None at runtime | `glob@15.0.9` (major) | Low | Defer to P2. |
| **GHSA-c859-jr93-m5j4** | `minimatch@10.2.6` (vulnerable `>=7.4.0 <=11.0.7`) | Moderate | Same as above | Offline maintenance scripts only. | None at runtime | `glob@15.0.9` (major) | Low | Defer to P2. |

---

## Cloud Functions Production Advisories (`npm --prefix functions audit --omit=dev`)

| Advisory ID | Package & Version | Severity | Dependency Path | Runtime Reachability | Exploitability | Compatible Fix | Regression Risk | Decision |
|---|---|---|---|---|---|---|---|---|
| **GHSA-rfgr-cjwv-66j6** | `semver@7.8.5` (vulnerable `>=7.0.0 <7.8.6`) | Moderate | `firebase-admin@12.7.0 -> jsonwebtoken@9.0.3 -> semver@7.8.5` | Used internally by `jsonwebtoken` for runtime checks; does not parse untrusted user semver ranges. | Very Low (no user-controlled range input) | **Yes** — `semver@7.8.6` (`npm --prefix functions audit fix --dry-run --omit=dev` confirmed `change semver 7.8.5 => 7.8.6`) | Low | **Not applied in P0** to avoid modifying pre-existing uncommitted `functions/package-lock.json`; apply in P1/P2 maintenance PR alongside Node 20 -> 22 runtime bump. |
| **GHSA-w5hq-g745-h8pq** | `uuid@10.0.0` (vulnerable `<11.1.1`) | Moderate | `firebase-admin@12.7.0` / `google-gax` / `teeny-request` -> `uuid@10.0.0` | Missing buffer bounds check in `v3`/`v5`/`v6` when caller supplies `buf`. SkillBridge does not expose user-controlled `buf` inputs to `uuid`. | Very Low | None without `firebase-admin@14.7.0` / `firebase-functions@7.4.1` (`isSemVerMajor: true`) | High (major breaking change across all Cloud Functions triggers & types) | Defer to P2/P3 planned SDK upgrade. |
| *(transitive)* | `firebase-admin@12.7.0`, `firebase-functions@5.1.1`, `google-gax`, `@google-cloud/firestore`, `@google-cloud/storage`, `teeny-request`, `retry-request` | Moderate | Transitive cascade from `uuid@10.0.0` | Same as above. | Very Low | `firebase-admin@14.7.0` & `firebase-functions@7.4.1` (major) | High | Defer to P2/P3 planned SDK upgrade. |

---

## Dry-Run Verification Evidence

- Executed `npm --prefix functions audit fix --dry-run --omit=dev` (exit `0`, read-only): confirmed only `semver 7.8.5 => 7.8.6` is patch-compatible; all remaining 8 advisories require `--force` (`firebase-admin@14.7.0`, breaking change).
- Note: `functions/package.json` targets Node `20`, while local environment runs Node `v24.22.3`; `firebase-tools` warned about `EBADENGINE` mismatch and outdated `firebase-functions`.
- Note: Root `npm audit` warning showed `protobufjs@7.6.6` postinstall script notice in `functions/`.

## Compensating Controls & Follow-Up

1. Move `glob` to `devDependencies` in P2 so production dependency scans stop reporting script-only advisories.
2. Apply `semver` patch (`7.8.5 -> 7.8.6`) in a clean lockfile maintenance commit after P0 sign-off.
3. Schedule a dedicated major upgrade PR (with full emulator regression tests) for `firebase@13.x`, `firebase-admin@14.x`, and `firebase-functions@7.x`.
