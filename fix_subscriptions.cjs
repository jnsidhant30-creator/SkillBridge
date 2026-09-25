const fs = require('fs');

// 1. Update firestoreService.ts
let service = fs.readFileSync('src/lib/firestoreService.ts', 'utf8');

// Replace subscribeToApplications
service = service.replace(
  /static subscribeToApplications\([\s\S]*?\([\s\S]*?\{[\s\S]*?onSnapshot\(collection\(db, COLLECTIONS\.APPLICATIONS\), \(snapshot\) => \{[\s\S]*?\}\);[\s\S]*?\} catch \(e\) \{[\s\S]*?return null;\n    \}\n  \}/g,
  `static subscribeToApplications(
    uid: string | undefined,
    role: string | undefined,
    callback: (apps: Application[]) => void
  ): Unsubscribe | null {
    if (!db || !uid || !role) return null;
    try {
      let q = collection(db, COLLECTIONS.APPLICATIONS) as any;
      if (role === 'STUDENT') {
        q = query(q, where('studentId', '==', uid));
      } else if (role === 'INDUSTRY') {
        q = query(q, where('industryId', '==', uid));
      } else {
        return null; // Institutions don't read apps this way yet
      }
      return onSnapshot(q, (snapshot: any) => {
        const apps = snapshot.docs.map((d: any) => d.data() as Application);
        callback(apps);
      });
    } catch (e) {
      console.warn('[Firestore] Applications subscription error:', e);
      return null;
    }
  }`
);

// Replace subscribeToOpportunities
service = service.replace(
  /static subscribeToOpportunities\([\s\S]*?\([\s\S]*?\{[\s\S]*?onSnapshot\(collection\(db, COLLECTIONS\.OPPORTUNITIES\), \(snapshot\) => \{[\s\S]*?\}\);[\s\S]*?\} catch \(e\) \{[\s\S]*?return null;\n    \}\n  \}/g,
  `static subscribeToOpportunities(
    uid: string | undefined,
    role: string | undefined,
    callback: (opps: Opportunity[]) => void
  ): Unsubscribe | null {
    if (!db || !uid) return null;
    try {
      let q = collection(db, COLLECTIONS.OPPORTUNITIES) as any;
      if (role === 'INDUSTRY') {
        q = query(q, where('industryId', '==', uid));
      } else if (role === 'STUDENT') {
        q = query(q, where('status', '==', 'PUBLISHED'));
      }
      return onSnapshot(q, (snapshot: any) => {
        const opps = snapshot.docs.map((d: any) => normalizeOpportunity(d.data() as Opportunity));
        callback(opps);
      });
    } catch (e) {
      console.warn('[Firestore] Opportunities subscription error:', e);
      return null;
    }
  }`
);

fs.writeFileSync('src/lib/firestoreService.ts', service);

// 2. Update App.tsx
let app = fs.readFileSync('src/App.tsx', 'utf8');
app = app.replace(
  /const unsubApps = FirestoreDataService\.subscribeToApplications\(\(remoteApps\) => \{/g,
  `const unsubApps = FirestoreDataService.subscribeToApplications(currentUser?.uid, customRole || undefined, (remoteApps) => {`
);

app = app.replace(
  /customRole === 'STUDENT'\n\s*\? FirestoreDataService\.subscribeToPublishedOpportunities\(\(remoteOpps\) => \{/g,
  `customRole === 'STUDENT'\n        ? FirestoreDataService.subscribeToPublishedOpportunities((remoteOpps) => {`
);

app = app.replace(
  /: FirestoreDataService\.subscribeToOpportunities\(\(remoteOpps\) => \{/g,
  `: FirestoreDataService.subscribeToOpportunities(currentUser?.uid, customRole || undefined, (remoteOpps) => {`
);

fs.writeFileSync('src/App.tsx', app);
console.log('Fixed subscriptions.');
