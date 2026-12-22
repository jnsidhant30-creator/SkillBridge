const { test } = require('node:test');
const assert = require('node:assert/strict');
const admin = require('firebase-admin');
const handlers = require('../lib/index');

// Exercise the actual callable handlers with isolated in-memory documents.
function setup(t) {
  const db = admin.firestore();
  const records = new Map();
  let sequence = 0;
  const context = uid => ({ auth: { uid, token: {} } });
  for (const [uid, role] of [['student', 'STUDENT'], ['company', 'INDUSTRY'], ['other', 'INDUSTRY']]) {
    records.set('users/' + uid, { role, approvalStatus: 'APPROVED' });
  }
  records.set('students/student', { fullName: 'Test Student', skills: [{ name: 'React', score: 90 }] });
  records.set('opportunities/intern', {
    status: 'PUBLISHED', industryId: 'company', title: 'Web Intern',
    requiredSkills: [{ name: 'React', score: 70 }], appliedCount: 0,
  });
  const snapshot = path => ({ exists: records.has(path), data: () => records.get(path) });
  t.mock.method(db, 'collection', name => {
    const filters = [];
    const collection = {
      doc(id = String(++sequence)) {
        const path = name + '/' + id;
        return {
          path,
          id,
          get: async () => snapshot(path),
          async set(data, options) {
            if (options?.merge && records.has(path)) {
              records.set(path, { ...records.get(path), ...data });
            } else {
              records.set(path, data);
            }
          },
          async delete() {
            records.delete(path);
          },
        };
      },
      where(key, op, value) { filters.push([key, value]); return collection; },
      limit() { return collection; },
      async get() {
        const docs = [...records]
          .filter(([path, record]) =>
            path.startsWith(name + '/') && filters.every(([key, value]) => record[key] === value))
          .map(([path, record]) => ({
            id: path.slice(name.length + 1),
            exists: true,
            data: () => record,
          }));
        return { empty: docs.length === 0, docs };
      },
      async add(value) { records.set(collection.doc().path, value); },
    };
    return collection;
  });
  t.mock.method(db, 'runTransaction', async callback => {
    const writes = [];
    const tx = {
      get: ref => ref.get(),
      set: (ref, data) => writes.push(() => records.set(ref.path, data)),
      update: (ref, data) => writes.push(() => {
        const existing = records.get(ref.path);
        const updated = { ...existing, ...data };
        if (data.appliedCount?.isEqual(admin.firestore.FieldValue.increment(1))) {
          updated.appliedCount = existing.appliedCount + 1;
        }
        records.set(ref.path, updated);
      }),
    };
    await callback(tx);
    writes.forEach(write => write());
  });
  return {
    records,
    apply: (extra = {}) => handlers.createApplicationAuthoritative.run(
      { opportunityId: 'intern', ...extra }, context('student')),
    advance: (status, uid = 'company') => handlers.updateApplicationStatusAuthoritative.run(
      { applicationId: 'student_intern', requestedStatus: status }, context(uid)),
  };
}

test('student submits a project, recruiter reviews and shortlists, history is retained', async t => {
  const { records, apply, advance } = setup(t);
  await apply({ projectUrl: 'https://example.org/project' });
  await advance('UNDER_REVIEW');
  await advance('SHORTLISTED');
  const saved = records.get('applications/student_intern');
  assert.equal(saved.projectUrl, 'https://example.org/project');
  assert.equal(saved.status, 'SHORTLISTED');
  assert.equal(saved.studentId, 'student');
  assert.ok(saved.matchScore > 0);
  assert.deepEqual(saved.statusHistory.map(entry => entry.status), ['APPLIED', 'UNDER_REVIEW', 'SHORTLISTED']);
  assert.equal(records.get('opportunities/intern').appliedCount, 1);
  assert.equal(records.get('storageAccessGrants/student_company')?.active, true);
  await advance('REJECTED');
  assert.equal(records.has('storageAccessGrants/student_company'), false);
});

test('optional attachments are omitted and a second application cannot increment the count', async t => {
  const { records, apply } = setup(t);
  await apply();
  const saved = records.get('applications/student_intern');
  for (const key of ['projectUrl', 'resumeUrl', 'coverLetter']) assert.ok(!(key in saved));
  await assert.rejects(apply(), { code: 'already-exists' });
  assert.equal(records.get('opportunities/intern').appliedCount, 1);
});

test('invalid project links and closed postings are rejected before saving', async t => {
  const { records, apply } = setup(t);
  await assert.rejects(apply({ projectUrl: 'not a URL' }), { code: 'invalid-argument' });
  records.get('opportunities/intern').status = 'CLOSED';
  await assert.rejects(apply(), { code: 'failed-precondition' });
  assert.equal(records.has('applications/student_intern'), false);
});

test('an invalid transition or a different recruiter leaves the application as applied', async t => {
  const { records, apply, advance } = setup(t);
  await apply();
  await assert.rejects(advance('SHORTLISTED'), { code: 'failed-precondition' });
  await assert.rejects(advance('UNDER_REVIEW', 'other'), { code: 'permission-denied' });
  assert.equal(records.get('applications/student_intern').status, 'APPLIED');
});
