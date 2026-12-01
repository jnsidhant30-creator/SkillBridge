"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.candidateSummary = exports.generateJobDescription = exports.skillGapGuidance = exports.matchExplanation = void 0;
const functions = require("firebase-functions");
const index_1 = require("./index"); // Assume requireRole is exported from index
const fallbackDisclaimer = 'AI-assisted explanation based on deterministic SkillBridge calculations (Skill 50%, Qual 15%, Int 15%, Exp 10%, Loc 5%, Cert 5%). Informational only.';
exports.matchExplanation = functions.https.onCall(async (data, context) => {
    if (!context.auth) {
        throw new functions.https.HttpsError('unauthenticated', 'User must be authenticated.');
    }
    // Both STUDENTS and INDUSTRY might need explanations
    const { opportunityTitle, overallScore, breakdown, strengths, gaps } = data;
    if (!opportunityTitle || typeof overallScore !== 'number') {
        throw new functions.https.HttpsError('invalid-argument', 'Missing required arguments for matchExplanation');
    }
    // Check if AI credential is configured (we don't have it, so we strictly use the fallback)
    // Returning the explicit deterministic fallback as required:
    return {
        summary: `Deterministic analysis indicates a ${overallScore}% overall match with ${opportunityTitle}. Key drivers include technical skill alignment (${breakdown?.skillScore || 0}/50) and academic eligibility (${breakdown?.qualificationScore || 0}/15).`,
        keyPoints: [
            `Skill Component: ${breakdown?.skillScore || 0}/50`,
            `Qualification: ${breakdown?.qualificationScore || 0}/15`,
            `Interest Match: ${breakdown?.interestScore || 0}/15`,
            `Experience Match: ${breakdown?.experienceScore || 0}/10`,
            `Location: ${breakdown?.locationScore || 0}/5`,
            `Certification: ${breakdown?.certificationScore || 0}/5`,
        ],
        strengths: strengths && strengths.length > 0 ? strengths : ['Meets baseline entry criteria'],
        gaps: gaps && gaps.length > 0 ? gaps : ['No critical skill deficits detected'],
        suggestedNextSteps: [
            'Complete practice assessments to benchmark your skills.',
            'Connect with a faculty mentor to review your application readiness.',
        ],
        disclaimer: fallbackDisclaimer,
        fallback: true,
    };
});
exports.skillGapGuidance = functions.https.onCall(async (data, context) => {
    if (!context.auth) {
        throw new functions.https.HttpsError('unauthenticated', 'User must be authenticated.');
    }
    const { studentName, gaps, targetRole } = data;
    if (!studentName || !Array.isArray(gaps)) {
        throw new functions.https.HttpsError('invalid-argument', 'Missing required arguments for skillGapGuidance');
    }
    // Deterministic fallback (no AI silently faked)
    const gapNames = gaps.map((g) => g.skillName || g).slice(0, 2);
    const gapStr = gapNames.length > 0 ? gapNames.join(' and ') : 'target technologies';
    return {
        guidance: `Master fundamental concepts, build a self-contained GitHub project demonstrating your capabilities in ${gapStr}, and practice building end-to-end integration workflows. [Deterministic Fallback]`,
        fallback: true
    };
});
exports.generateJobDescription = functions.https.onCall(async (data, context) => {
    if (!context.auth) {
        throw new functions.https.HttpsError('unauthenticated', 'User must be authenticated.');
    }
    // Only Industry or Admin should generate JDs
    await (0, index_1.requireRole)(context.auth.uid, ['INDUSTRY', 'ADMIN']);
    const { title, type, industrySector } = data;
    if (!title || !type || !industrySector) {
        throw new functions.https.HttpsError('invalid-argument', 'Missing required arguments for generateJobDescription');
    }
    return {
        description: `We are looking for a high-potential ${title} (${type}) passionate about engineering best practices in the ${industrySector} sector. [Deterministic Fallback]`,
        suggestedSkills: [
            { name: 'Core Language', score: 80, mandatory: true },
            { name: 'Databases & SQL', score: 75, mandatory: true },
            { name: 'System Architecture', score: 65, mandatory: false },
        ],
        fallback: true
    };
});
exports.candidateSummary = functions.https.onCall(async (data, context) => {
    if (!context.auth) {
        throw new functions.https.HttpsError('unauthenticated', 'User must be authenticated.');
    }
    // Only Industry or Admin should see candidate summaries for recruitment
    await (0, index_1.requireRole)(context.auth.uid, ['INDUSTRY', 'ADMIN']);
    const { candidateName, opportunityTitle, matchScore, strengths, gaps } = data;
    if (!candidateName || !opportunityTitle || typeof matchScore !== 'number') {
        throw new functions.https.HttpsError('invalid-argument', 'Missing required arguments for candidateSummary');
    }
    const strengthsStr = strengths && strengths.length > 0 ? strengths.slice(0, 2).join(', ') : 'foundation';
    const gapsStr = gaps && gaps.length > 0 ? gaps.slice(0, 2).join(', ') : 'applied scenarios';
    return {
        summary: `${candidateName} demonstrates a strong ${matchScore}% alignment with the core requirements of ${opportunityTitle}. Strongest in ${strengthsStr}. Recommend focusing technical screening on ${gapsStr}. [Deterministic Fallback]`,
        fallback: true
    };
});
//# sourceMappingURL=aiFunctions.js.map