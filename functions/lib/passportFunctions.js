"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.publishPublicPassport = void 0;
const functions = require("firebase-functions");
const admin = require("firebase-admin");
const index_1 = require("./index");
const db = admin.firestore();
function generateLedgerHash(studentId, fullName, institution, verifiedCertsCount, verifiedSkillsCount) {
    const payload = `SKILLBRIDGE:${studentId}:${fullName}:${institution}:${verifiedCertsCount}:${verifiedSkillsCount}`;
    let hash1 = 0x811c9dc5;
    let hash2 = 0x55555555;
    for (let i = 0; i < payload.length; i++) {
        const char = payload.charCodeAt(i);
        hash1 ^= char;
        hash1 = (hash1 * 0x01000193) >>> 0;
        hash2 ^= char;
        hash2 = (hash2 * 0x01000193 + (char << 3)) >>> 0;
    }
    const part1 = hash1.toString(16).padStart(8, '0');
    const part2 = hash2.toString(16).padStart(8, '0');
    const part3 = (hash1 ^ hash2).toString(16).padStart(8, '0');
    const part4 = ((hash1 + hash2) >>> 0).toString(16).padStart(8, '0');
    return `SB-LEDGER-${part1}${part2}${part3}${part4}`.toUpperCase();
}
exports.publishPublicPassport = functions.https.onCall(async (data, context) => {
    if (!context.auth) {
        throw new functions.https.HttpsError('unauthenticated', 'User must be authenticated.');
    }
    const { isPublic, settings } = data;
    const studentId = context.auth.uid;
    const isPublicBool = isPublic !== false;
    // Verify student role
    const userData = await (0, index_1.requireRole)(studentId, 'STUDENT');
    const studentRef = db.collection('students').doc(studentId);
    const studentSnap = await studentRef.get();
    if (!studentSnap.exists) {
        throw new functions.https.HttpsError('not-found', 'Student profile not found.');
    }
    const student = studentSnap.data() || {};
    // 1. Gather all authoritative assessment results
    const resultsSnap = await db.collection('assessmentResults').where('studentId', '==', studentId).get();
    const combinedResults = [];
    resultsSnap.forEach((doc) => {
        combinedResults.push({ id: doc.id, ...doc.data() });
    });
    const assessedSkillMap = new Map();
    for (const r of combinedResults) {
        if (Array.isArray(r.skillScores)) {
            for (const ss of r.skillScores) {
                const norm = ss.skillName.trim().toLowerCase();
                if (!assessedSkillMap.has(norm) || ss.score > (assessedSkillMap.get(norm)?.score || 0)) {
                    assessedSkillMap.set(norm, {
                        assessmentTitle: r.assessmentTitle || 'Proctored Assessment',
                        score: ss.score,
                        completedAt: r.submittedAt || r.completedAt,
                    });
                }
            }
        }
    }
    // 2. Map Skills
    const skills = (student.skills || []).map((s) => {
        const norm = (s.name || '').trim().toLowerCase();
        const assessmentInfo = assessedSkillMap.get(norm);
        let status = 'SELF_DECLARED';
        if (s.verified) {
            status = 'VERIFIED';
        }
        else if (assessmentInfo) {
            status = 'ASSESSED';
        }
        return {
            name: s.name,
            score: s.score || 0,
            category: s.category || '',
            status,
            verified: !!s.verified,
            lastTested: s.lastTested || assessmentInfo?.completedAt || null,
            assessmentEvidence: assessmentInfo || null,
        };
    });
    // 3. Filter Certifications (VERIFIED only)
    const certsSnap = await db.collection('certifications').where('studentId', '==', studentId).get();
    const verifiedCertifications = [];
    certsSnap.forEach((doc) => {
        const c = doc.data();
        if (c.status === 'VERIFIED' || c.verified === true) {
            verifiedCertifications.push({
                id: doc.id,
                name: c.name,
                issuingOrganization: c.issuingOrganization,
                credentialId: c.credentialId || null,
                issueDate: c.issueDate || null,
                expiryDate: c.expiryDate || null,
                credentialUrl: c.credentialUrl || null,
                verifiedAt: c.verifiedAt || c.updatedAt || null,
                verifiedBy: c.verifiedBy || null,
                status: 'VERIFIED',
            });
        }
    });
    // 4. Projects
    const projectsSnap = await db.collection('projects').where('studentId', '==', studentId).get();
    const studentProjects = [];
    projectsSnap.forEach((doc) => {
        const p = doc.data();
        studentProjects.push({
            id: doc.id,
            title: p.title,
            description: p.description || '',
            technologies: p.technologies || [],
            githubUrl: p.githubUrl || null,
            liveUrl: p.liveUrl || null,
            verified: !!p.verified,
            createdAt: p.createdAt || null,
            updatedAt: p.updatedAt || null,
        });
    });
    // 5. Assessment Evidence (Sanitized)
    const assessmentEvidence = combinedResults.map((r) => ({
        id: r.id,
        assessmentId: r.assessmentId,
        assessmentTitle: r.assessmentTitle || 'Proctored Assessment',
        overallScore: r.overallScore || 0,
        submittedAt: r.submittedAt || null,
        attemptNumber: r.attemptNumber || 1,
        skillScores: (r.skillScores || []).map((ss) => ({
            skillName: ss.skillName,
            score: ss.score,
        })),
    }));
    // 6. Learning Evidence
    const progressSnap = await db.collection('learningProgress').where('studentId', '==', studentId).get();
    const learningEvidence = [];
    progressSnap.forEach((doc) => {
        const p = doc.data();
        if (p.status === 'COMPLETED') {
            learningEvidence.push({
                id: `ev-lr-${doc.id}`,
                resourceId: p.resourceId,
                resourceTitle: p.resourceTitle || 'Industry Competency Learning Module',
                skillName: p.skillName || 'Technical Skill',
                provider: p.provider || 'SkillBridge Academy',
                completedAt: p.completedAt || p.updatedAt || null,
                isVerifiedSkill: false,
            });
        }
    });
    const nowIso = new Date().toISOString();
    const ledgerHash = generateLedgerHash(studentId, userData.fullName || student.fullName || 'Student', student.institutionName || 'Accredited Institution', verifiedCertifications.length, skills.filter((s) => s.verified).length);
    const safeSettings = settings || {
        showProjects: true,
        showAssessments: true,
        showLearning: true,
    };
    const publicPassport = {
        id: studentId,
        studentId,
        fullName: userData.fullName || student.fullName || 'Student',
        headline: safeSettings.customHeadline || student.bio || `${student.degree || 'B.Tech'} candidate in ${student.branch || 'Engineering'}`,
        bio: safeSettings.customBio || student.bio || '',
        institutionName: student.institutionName || 'Accredited University Partner',
        degree: student.degree || 'Bachelor of Technology',
        branch: student.branch || 'Computer Science & Engineering',
        graduationYear: student.graduationYear || null,
        profilePhotoUrl: student.profilePhotoUrl || null,
        isPublic: isPublicBool,
        skills,
        verifiedCertifications,
        projects: safeSettings.showProjects ? studentProjects : [],
        assessmentEvidence: safeSettings.showAssessments ? assessmentEvidence : [],
        learningEvidence: safeSettings.showLearning ? learningEvidence : [],
        readinessScore: student.readinessScore || 0,
        ledgerHash,
        publishedAt: nowIso,
        updatedAt: nowIso,
    };
    await db.collection('publicPassports').doc(studentId).set(publicPassport);
    return { success: true, publicPassport };
});
//# sourceMappingURL=passportFunctions.js.map