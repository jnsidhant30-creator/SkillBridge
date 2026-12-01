# Owner Information Required Before Public Launch

**Project:** SkillBridge (`C:\Users\jnsid\Downloads\skill`)  
**Audit Date:** November 26, 2026  
**Launch Status:** **BLOCKED FOR PUBLIC/COMMERCIAL LAUNCH** until every legal, governance, contact, and configuration item below is supplied and verified by the platform owner and legal counsel.

> [!IMPORTANT]
> The frontend intentionally avoids fabricating corporate registration details, physical addresses, support inboxes, DPDP Grievance Officer contacts, retention durations, or compliance certifications. Until the owner supplies real values, `/privacy`, `/terms`, `/about`, and `/contact` display explicit pre-launch notices informing visitors that operator disclosures are pending.

---

## 1. Legal Entity & Corporate Disclosures

These items must be finalized by the platform owner and published across [PrivacyPolicyPage.tsx](file:///c:/Users/jnsid/Downloads/skill/src/pages/public/PrivacyPolicyPage.tsx), [TermsPage.tsx](file:///c:/Users/jnsid/Downloads/skill/src/pages/public/TermsPage.tsx), and [AboutPage.tsx](file:///c:/Users/jnsid/Downloads/skill/src/pages/public/AboutPage.tsx):

| Item | Current Pre-Launch State | Required Owner Input | Affected Pages / Services |
|---|---|---|---|
| **Legal Entity Name** | Flagged as pending owner verification | Registered company, society, trust, LLP, or public-sector body name | `/privacy`, `/terms`, `/about` |
| **Corporate / Statutory Registration Number** | Not disclosed | CIN, LLPIN, Trust/Society registration, GSTIN (if applicable), or government department charter | `/privacy`, `/terms`, `/about` |
| **Registered Office Physical Address** | Not disclosed | Complete street address, city, state, PIN code, and country | `/privacy`, `/terms`, `/contact` |
| **Governing Law & Jurisdiction** | Not finalized | Governing statutory jurisdiction and exclusive court venue for Terms & Conditions | `/terms` |
| **Effective Dates & Version Numbers** | Placeholder/pending launch date | Exact legal effective date and last-updated revision tag | `/privacy`, `/terms` |

---

## 2. Official Contact Channels & DPDP Grievance Officer

India's Digital Personal Data Protection (DPDP) Act, 2023 and standard platform governance require monitored, verifiable contacts before accepting real user traffic:

| Contact Role | Current State in Codebase | Required Owner Input | Files Requiring Update |
|---|---|---|---|
| **Official Support Email** | Pending on public `/contact`; default fallback `'admin@skillbridge.rajasthan.gov.in'` in [adminService.ts](file:///c:/Users/jnsid/Downloads/skill/src/services/adminService.ts#L1332-L1343) | Monitored support inbox controlled by the operating organization | [ContactSupportPage.tsx](file:///c:/Users/jnsid/Downloads/skill/src/pages/public/ContactSupportPage.tsx), `masterData/platformSettings`, [adminService.ts](file:///c:/Users/jnsid/Downloads/skill/src/services/adminService.ts#L1332-L1343) |
| **DPDP Data Protection / Grievance Officer** | Explicitly flagged as pending owner disclosure | Officer full name (or designated role), dedicated email, response SLA window, and postal address | [PrivacyPolicyPage.tsx](file:///c:/Users/jnsid/Downloads/skill/src/pages/public/PrivacyPolicyPage.tsx) |
| **Platform Settings Default Phone** | Placeholder `'+91 141 270 0000'` and `'SkillBridge Rajasthan'` fallback in [adminService.ts](file:///c:/Users/jnsid/Downloads/skill/src/services/adminService.ts#L1333-L1336) | Confirm whether Rajasthan `.gov.in` branding/domain applies or replace defaults with verified operating details | [adminService.ts](file:///c:/Users/jnsid/Downloads/skill/src/services/adminService.ts#L1333-L1336) |

---

## 3. Data Retention, Deletion SLAs & Third-Party Disclosures

Before legal sign-off, owner and legal counsel must specify concrete operational policies:

1. **Data Retention Durations (`/privacy`):**
   - Active and inactive Student profile, assessment, application, and placement record retention timelines.
   - Institutional & Industry verification document retention periods (stored under Cloud Storage `verification_documents`).
   - Audit log (`auditLogs`) and security telemetry retention window.
   - Account deletion / erasure SLA upon Student Data Principal request.
2. **Third-Party Processor Disclosures (`/privacy`):**
   - Verify and approve disclosures covering Google Firebase (Auth, Firestore, Storage, Cloud Functions), Gemini API (`@google/genai` integration where enabled), and Vercel frontend hosting ([vercel.json](file:///c:/Users/jnsid/Downloads/skill/vercel.json)).
3. **Consent for Minor Students:**
   - If the platform onboards students under 18 years of age, implement verifiable parental/guardian consent workflows as mandated by DPDP Act Section 9 before opening registration to minors.
4. **Certifications & Affiliation Claims (`/about`):**
   - Confirm no unverified government endorsement, AICTE/UGC accreditation claim, ISO certification, or external security audit badge is added unless backed by active documentary proof.

---

## 4. Technical & Security Owner Approvals Required

The read-only security audit identified areas intentionally left untouched to honor change-control constraints (details in [SECURITY_VERIFICATION_REPORT.md](file:///c:/Users/jnsid/Downloads/skill/SECURITY_VERIFICATION_REPORT.md)):

1. **Approve Least-Privilege Tightening of `firestore.rules` & `storage.rules`:**
   - Review [firestore.rules](file:///c:/Users/jnsid/Downloads/skill/firestore.rules) `students` read (`L85`) and update (`L97`) rules where `isInstitution()` currently permits institution access to unlinked students (`!('institutionId' in resource.data)`), plus authenticated reads on `industries` (`L106`) / `institutions` (`L117`) and `certifications` (`L177`/`L182`).
   - Review [storage.rules](file:///c:/Users/jnsid/Downloads/skill/storage.rules) `verification_documents` (`L62-L63`) and `messageAttachments` (`L69-L71`) for tighter owner/participant scoping before deploying rules to `skillbridge-ff3f4`.
2. **Confirm Admin UID Provisioning (`AUTHORIZED_ADMIN_UID`):**
   - Confirm `'vSqv8j3sima1LUvFSsaphAiwdKe2'` ([auth.ts](file:///c:/Users/jnsid/Downloads/skill/src/constants/auth.ts)) is the intended sole production administrator UID and that its `{ role: 'ADMIN', admin: true }` custom claims are provisioned on production Firebase Auth before go-live.
3. **Production Environment Secrets & Deployment Variables:**
   - Ensure `VITE_USE_FIREBASE_EMULATORS` is unset or `"false"` and `VITE_FIREBASE_PROJECT_ID="skillbridge-ff3f4"` (see [.env.example](file:///c:/Users/jnsid/Downloads/skill/.env.example)) in Vercel production build settings, and verify any Gemini / server-side secrets are scoped strictly to backend Cloud Functions/server environments rather than `VITE_*` client env vars.
4. **Concurrent Backend Load Benchmark (Beyond Frontend Audit):**
   - Previous frontend CDP telemetry measures single-client load performance only. Production Firebase quotas, Cloud Function cold starts, and multi-user concurrency SLAs must be validated against an isolated Firebase staging project (`Blaze` plan if testing Cloud Functions under load) before public launch.
