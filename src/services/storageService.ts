import { Application } from '../types/application';
import { Assessment, AssessmentResult } from '../types/assessment';
import { Certification } from '../types/certification';
import { Opportunity } from '../types/opportunity';
import { IndustryProfile, InstitutionProfile, Student, UserRole } from '../types/user';
import { LearningResource, LearningProgress } from '../types/learning';
import { Project } from '../types/project';
import { PublicPassport, StudentPassportSettings } from '../types/passport';
import { MentorshipRequest, FacultyCollaboration } from '../types/mentorship';
import { CareerTarget, StudentCareerPreference } from '../types/career';
import { Interview, Placement } from '../types/placement';
import { AppNotification } from '../types/notification';
import {
  candidatePool,
  demoAssessments,
  demoCertifications,
  demoIndustryProfiles,
  demoInstitutionProfile,
  demoOpportunities,
  primaryStudent,
  demoMentorshipRequests,
  demoFacultyCollaborations,
} from '../data/demoData';
import { canonicalCareerTargets } from '../data/careerTargetsData';
import { canonicalLearningResources } from '../data/learningResourcesData';
import { canonicalSeedProjects } from '../data/projectsData';
import { calculateMatchScore } from '../lib/matchingEngine';
import { FirestoreDataService } from '../lib/firestoreService';

const STORAGE_KEYS = {
  ACTIVE_ROLE: 'skillbridge_active_role',
  STUDENTS: 'skillbridge_students',
  CURRENT_STUDENT_ID: 'skillbridge_current_student_id',
  OPPORTUNITIES: 'skillbridge_opportunities',
  APPLICATIONS: 'skillbridge_applications',
  ASSESSMENTS: 'skillbridge_assessments',
  ASSESSMENT_RESULTS: 'skillbridge_assessment_results',
  CERTIFICATIONS: 'skillbridge_certifications',
  INDUSTRY_PROFILES: 'skillbridge_industry_profiles',
  INSTITUTION_PROFILE: 'skillbridge_institution_profile',
  LEARNING_RESOURCES: 'skillbridge_learning_resources',
  LEARNING_PROGRESS: 'skillbridge_learning_progress',
  PROJECTS: 'skillbridge_projects',
  PUBLIC_PASSPORTS: 'skillbridge_public_passports',
  PASSPORT_SETTINGS: 'skillbridge_passport_settings',
  MENTORSHIP_REQUESTS: 'skillbridge_mentorship_requests',
  FACULTY_COLLABORATIONS: 'skillbridge_faculty_collaborations',
  CAREER_TARGETS: 'skillbridge_career_targets',
  STUDENT_CAREER_PREFERENCES: 'skillbridge_student_career_preferences',
  INTERVIEWS: 'skillbridge_interviews',
  PLACEMENTS: 'skillbridge_placements',
  NOTIFICATIONS: 'skillbridge_notifications',
};

const memoryStore: Record<string, string> = {};

function getFromStorage<T>(key: string, fallback: T): T {
  try {
    if (typeof localStorage === 'undefined') {
      const mem = memoryStore[key];
      if (!mem) return fallback;
      return JSON.parse(mem) as T;
    }
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function setToStorage<T>(key: string, value: T): void {
  try {
    if (typeof localStorage === 'undefined') {
      memoryStore[key] = JSON.stringify(value);
      return;
    }
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // quota exceeded or SSR
  }
}

export class SkillBridgeStorage {
  static getActiveRole(): UserRole {
    return getFromStorage<UserRole>(STORAGE_KEYS.ACTIVE_ROLE, 'STUDENT');
  }

  static setActiveRole(role: UserRole): void {
    setToStorage(STORAGE_KEYS.ACTIVE_ROLE, role);
  }

  static getCurrentStudentId(): string {
    return getFromStorage<string>(STORAGE_KEYS.CURRENT_STUDENT_ID, primaryStudent.uid);
  }

  static setCurrentStudentId(uid: string): void {
    setToStorage(STORAGE_KEYS.CURRENT_STUDENT_ID, uid);
  }

  static getCurrentStudent(): Student | undefined {
    const uid = this.getCurrentStudentId();
    return this.getStudentById(uid);
  }

  static setCurrentStudent(student: Student): void {
    this.saveStudent(student);
    this.setCurrentStudentId(student.uid);
  }

  static getStudents(): Student[] {
    return getFromStorage<Student[]>(STORAGE_KEYS.STUDENTS, candidatePool);
  }

  static getStudentById(id: string): Student | undefined {
    const students = this.getStudents();
    return students.find((s) => s.uid === id) || primaryStudent;
  }

  static saveStudent(student: Student): void {
    const students = this.getStudents();
    const idx = students.findIndex((s) => s.uid === student.uid);
    const updated = { ...student, updatedAt: new Date().toISOString() };
    if (idx >= 0) {
      students[idx] = updated;
    } else {
      students.push(updated);
    }
    setToStorage(STORAGE_KEYS.STUDENTS, students);
    // Fire-and-forget sync to Cloud Firestore
    FirestoreDataService.saveStudent(updated);
  }

  static getOpportunities(): Opportunity[] {
    return getFromStorage<Opportunity[]>(
      STORAGE_KEYS.OPPORTUNITIES,
      demoOpportunities
    );
  }

  static saveOpportunity(opp: Opportunity): void {
    const opps = this.getOpportunities();
    const idx = opps.findIndex((o) => o.id === opp.id);
    const updated = { ...opp, updatedAt: new Date().toISOString() };
    if (idx >= 0) {
      opps[idx] = updated;
    } else {
      opps.unshift(updated);
    }
    setToStorage(STORAGE_KEYS.OPPORTUNITIES, opps);
    // Fire-and-forget sync to Cloud Firestore
    FirestoreDataService.saveOpportunity(updated);
  }

  static getApplications(): Application[] {
    // Default applications seeded with initial match calculations
    const defaultApps: Application[] = [];
    const opp = demoOpportunities[0];
    candidatePool.forEach((cand, i) => {
      const match = calculateMatchScore(cand, opp);
      const statuses: Application['status'][] = [
        'SHORTLISTED',
        'INTERVIEW',
        'UNDER_REVIEW',
        'APPLIED',
        'APPLIED',
      ];
      defaultApps.push({
        id: `app-seed-${cand.uid}-${opp.id}`,
        studentId: cand.uid,
        studentName: cand.fullName,
        studentEmail: cand.email,
        studentBranch: cand.branch,
        studentDegree: cand.degree,
        studentLocation: cand.location,
        studentReadinessScore: cand.readinessScore,
        opportunityId: opp.id,
        opportunityTitle: opp.title,
        opportunityType: opp.type,
        industryId: opp.industryId,
        companyName: opp.companyName,
        matchScore: match.overallScore,
        matchBreakdown: match.breakdown,
        skillMatchItems: match.skillBreakdown,
        strengths: match.strengths,
        gaps: match.gaps,
        status: statuses[i] || 'APPLIED',
        appliedAt: new Date(Date.now() - (i + 1) * 86400000 * 2).toISOString(),
        updatedAt: new Date().toISOString(),
      });
    });

    return getFromStorage<Application[]>(STORAGE_KEYS.APPLICATIONS, defaultApps);
  }

  static getApplicationById(id: string): Application | undefined {
    const apps = this.getApplications();
    return apps.find((a) => a.id === id);
  }

  static saveApplication(app: Application): void {
    const apps = this.getApplications();
    const idx = apps.findIndex((a) => a.id === app.id);
    const updated = { ...app, updatedAt: new Date().toISOString() };
    if (idx >= 0) {
      apps[idx] = updated;
    } else {
      apps.unshift(updated);
    }
    setToStorage(STORAGE_KEYS.APPLICATIONS, apps);
    // Fire-and-forget sync to Cloud Firestore
    FirestoreDataService.saveApplication(updated);
  }

  static saveApplications(apps: Application[]): void {
    setToStorage(STORAGE_KEYS.APPLICATIONS, apps);
  }

  static clearStorage(): void {
    if (typeof localStorage !== 'undefined') {
      localStorage.clear();
    }
  }

  static getAssessments(): Assessment[] {
    return getFromStorage<Assessment[]>(
      STORAGE_KEYS.ASSESSMENTS,
      demoAssessments
    );
  }

  static getAssessmentResults(): AssessmentResult[] {
    return getFromStorage<AssessmentResult[]>(
      STORAGE_KEYS.ASSESSMENT_RESULTS,
      []
    );
  }

  static saveAssessmentResult(result: AssessmentResult): void {
    const results = this.getAssessmentResults();
    results.unshift(result);
    setToStorage(STORAGE_KEYS.ASSESSMENT_RESULTS, results);
  }

  static getCertifications(): Certification[] {
    return getFromStorage<Certification[]>(
      STORAGE_KEYS.CERTIFICATIONS,
      demoCertifications
    );
  }

  static saveCertification(cert: Certification): void {
    const certs = this.getCertifications();
    const idx = certs.findIndex((c) => c.id === cert.id);
    if (idx >= 0) {
      certs[idx] = { ...cert, updatedAt: new Date().toISOString() };
    } else {
      certs.unshift({ ...cert, updatedAt: new Date().toISOString() });
    }
    setToStorage(STORAGE_KEYS.CERTIFICATIONS, certs);
  }

  static getIndustryProfiles(): IndustryProfile[] {
    return getFromStorage<IndustryProfile[]>(
      STORAGE_KEYS.INDUSTRY_PROFILES,
      demoIndustryProfiles
    );
  }

  static getInstitutionProfile(): InstitutionProfile {
    return getFromStorage<InstitutionProfile>(
      STORAGE_KEYS.INSTITUTION_PROFILE,
      demoInstitutionProfile
    );
  }

  static getLearningResources(): LearningResource[] {
    return getFromStorage<LearningResource[]>(
      STORAGE_KEYS.LEARNING_RESOURCES,
      canonicalLearningResources
    );
  }

  static saveLearningResource(resource: LearningResource): void {
    const list = this.getLearningResources();
    const idx = list.findIndex((r) => r.id === resource.id);
    if (idx >= 0) {
      list[idx] = { ...resource, updatedAt: new Date().toISOString() };
    } else {
      list.unshift({ ...resource, updatedAt: new Date().toISOString() });
    }
    setToStorage(STORAGE_KEYS.LEARNING_RESOURCES, list);
  }

  static getLearningProgress(): LearningProgress[] {
    return getFromStorage<LearningProgress[]>(
      STORAGE_KEYS.LEARNING_PROGRESS,
      []
    );
  }

  static getStudentLearningProgress(studentId: string): LearningProgress[] {
    return this.getLearningProgress().filter((p) => p.studentId === studentId);
  }

  static saveLearningProgress(progress: LearningProgress): void {
    const list = this.getLearningProgress();
    const idx = list.findIndex((p) => p.id === progress.id);
    if (idx >= 0) {
      list[idx] = { ...progress, updatedAt: new Date().toISOString() };
    } else {
      list.push({ ...progress, updatedAt: new Date().toISOString() });
    }
    setToStorage(STORAGE_KEYS.LEARNING_PROGRESS, list);
  }

  // --- Phase 9: Canonical Projects (projects/{projectId}) ---
  static getProjects(): Project[] {
    return getFromStorage<Project[]>(STORAGE_KEYS.PROJECTS, canonicalSeedProjects);
  }

  static getStudentProjects(studentId: string): Project[] {
    return this.getProjects().filter((p) => p.studentId === studentId);
  }

  static saveProject(project: Project): void {
    const list = this.getProjects();
    const idx = list.findIndex((p) => p.id === project.id);
    const updated = { ...project, updatedAt: new Date().toISOString() };
    if (idx >= 0) {
      list[idx] = updated;
    } else {
      list.unshift(updated);
    }
    setToStorage(STORAGE_KEYS.PROJECTS, list);
  }

  static deleteProject(projectId: string): void {
    const list = this.getProjects().filter((p) => p.id !== projectId);
    setToStorage(STORAGE_KEYS.PROJECTS, list);
  }

  // --- Phase 9: Public Passports (publicPassports/{studentId}) ---
  static getPublicPassports(): PublicPassport[] {
    return getFromStorage<PublicPassport[]>(STORAGE_KEYS.PUBLIC_PASSPORTS, []);
  }

  static getPublicPassport(studentId: string): PublicPassport | undefined {
    return this.getPublicPassports().find((p) => p.id === studentId || p.studentId === studentId);
  }

  static savePublicPassport(passport: PublicPassport): void {
    const list = this.getPublicPassports();
    const idx = list.findIndex((p) => p.id === passport.id || p.studentId === passport.studentId);
    const updated = { ...passport, updatedAt: new Date().toISOString() };
    if (idx >= 0) {
      list[idx] = updated;
    } else {
      list.unshift(updated);
    }
    setToStorage(STORAGE_KEYS.PUBLIC_PASSPORTS, list);
  }

  // --- Phase 9: Passport Visibility & Privacy Settings ---
  static getPassportSettings(studentId: string): StudentPassportSettings {
    const all = getFromStorage<Record<string, StudentPassportSettings>>(
      STORAGE_KEYS.PASSPORT_SETTINGS,
      {}
    );
    return (
      all[studentId] || {
        isPublic: true,
        showProjects: true,
        showAssessments: true,
        showLearning: true,
        updatedAt: new Date().toISOString(),
      }
    );
  }

  static savePassportSettings(studentId: string, settings: StudentPassportSettings): void {
    const all = getFromStorage<Record<string, StudentPassportSettings>>(
      STORAGE_KEYS.PASSPORT_SETTINGS,
      {}
    );
    all[studentId] = { ...settings, updatedAt: new Date().toISOString() };
    setToStorage(STORAGE_KEYS.PASSPORT_SETTINGS, all);
  }

  // --- Phase 10: Mentorship Requests (mentorshipRequests/{requestId}) ---
  static getMentorshipRequests(): MentorshipRequest[] {
    return getFromStorage<MentorshipRequest[]>(
      STORAGE_KEYS.MENTORSHIP_REQUESTS,
      []
    );
  }

  static getMentorshipRequestById(requestId: string): MentorshipRequest | undefined {
    return this.getMentorshipRequests().find((r) => r.id === requestId);
  }

  static saveMentorshipRequest(request: MentorshipRequest): void {
    const list = this.getMentorshipRequests();
    const idx = list.findIndex((r) => r.id === request.id);
    const updated = { ...request, updatedAt: new Date().toISOString() };
    if (idx >= 0) {
      list[idx] = updated;
    } else {
      list.unshift(updated);
    }
    setToStorage(STORAGE_KEYS.MENTORSHIP_REQUESTS, list);
  }

  static deleteMentorshipRequest(requestId: string): void {
    const list = this.getMentorshipRequests().filter((r) => r.id !== requestId);
    setToStorage(STORAGE_KEYS.MENTORSHIP_REQUESTS, list);
  }

  // --- Phase 10: Faculty Collaborations (facultyCollaborations/{collaborationId}) ---
  static getFacultyCollaborations(): FacultyCollaboration[] {
    return getFromStorage<FacultyCollaboration[]>(
      STORAGE_KEYS.FACULTY_COLLABORATIONS,
      []
    );
  }

  static getFacultyCollaborationById(id: string): FacultyCollaboration | undefined {
    return this.getFacultyCollaborations().find((c) => c.id === id);
  }

  static saveFacultyCollaboration(collab: FacultyCollaboration): void {
    const list = this.getFacultyCollaborations();
    const idx = list.findIndex((c) => c.id === collab.id);
    const updated = { ...collab, updatedAt: new Date().toISOString() };
    if (idx >= 0) {
      list[idx] = updated;
    } else {
      list.unshift(updated);
    }
    setToStorage(STORAGE_KEYS.FACULTY_COLLABORATIONS, list);
  }

  static deleteFacultyCollaboration(id: string): void {
    const list = this.getFacultyCollaborations().filter((c) => c.id !== id);
    setToStorage(STORAGE_KEYS.FACULTY_COLLABORATIONS, list);
  }

  // --- Phase 11: Career Targets (careerTargets/{careerTargetId}) ---
  static getCareerTargets(): CareerTarget[] {
    return getFromStorage<CareerTarget[]>(
      STORAGE_KEYS.CAREER_TARGETS,
      canonicalCareerTargets
    );
  }

  static getCareerTargetById(id: string): CareerTarget | undefined {
    return this.getCareerTargets().find((c) => c.id === id);
  }

  static saveCareerTarget(target: CareerTarget): void {
    const list = this.getCareerTargets();
    const idx = list.findIndex((c) => c.id === target.id);
    const updated = { ...target, updatedAt: new Date().toISOString() };
    if (idx >= 0) {
      list[idx] = updated;
    } else {
      list.push(updated);
    }
    setToStorage(STORAGE_KEYS.CAREER_TARGETS, list);
  }

  // --- Phase 11: Student Career Preferences (studentCareerTargets/{uid}) ---
  static getStudentCareerPreferences(): Record<string, StudentCareerPreference> {
    return getFromStorage<Record<string, StudentCareerPreference>>(
      STORAGE_KEYS.STUDENT_CAREER_PREFERENCES,
      {}
    );
  }

  static getStudentCareerPreference(studentId: string): StudentCareerPreference | undefined {
    return this.getStudentCareerPreferences()[studentId];
  }

  static saveStudentCareerPreference(preference: StudentCareerPreference): void {
    const all = this.getStudentCareerPreferences();
    all[preference.studentId] = {
      ...preference,
      updatedAt: new Date().toISOString(),
    };
    setToStorage(STORAGE_KEYS.STUDENT_CAREER_PREFERENCES, all);
  }

  // --- Phase 12: Interviews (interviews/{interviewId}) ---
  static getInterviews(): Interview[] {
    return getFromStorage<Interview[]>(STORAGE_KEYS.INTERVIEWS, []);
  }

  static getInterviewById(interviewId: string): Interview | undefined {
    return this.getInterviews().find((i) => i.id === interviewId);
  }

  static getInterviewsByApplication(applicationId: string): Interview[] {
    return this.getInterviews().filter((i) => i.applicationId === applicationId);
  }

  static getInterviewsByStudent(studentId: string): Interview[] {
    return this.getInterviews().filter((i) => i.studentId === studentId);
  }

  static getInterviewsByIndustry(industryId: string): Interview[] {
    return this.getInterviews().filter((i) => i.industryId === industryId);
  }

  static saveInterview(interview: Interview): void {
    const list = this.getInterviews();
    const idx = list.findIndex((i) => i.id === interview.id);
    const updated = { ...interview, updatedAt: new Date().toISOString() };
    if (idx >= 0) {
      list[idx] = updated;
    } else {
      list.unshift(updated);
    }
    setToStorage(STORAGE_KEYS.INTERVIEWS, list);
  }

  static saveInterviews(interviews: Interview[]): void {
    setToStorage(STORAGE_KEYS.INTERVIEWS, interviews);
  }

  // --- Phase 12: Placements (placements/{placementId}) ---
  static getPlacements(): Placement[] {
    return getFromStorage<Placement[]>(STORAGE_KEYS.PLACEMENTS, []);
  }

  static getPlacementById(placementId: string): Placement | undefined {
    return this.getPlacements().find((p) => p.id === placementId);
  }

  static getPlacementByApplication(applicationId: string): Placement | undefined {
    return this.getPlacements().find((p) => p.applicationId === applicationId);
  }

  static getPlacementsByStudent(studentId: string): Placement[] {
    return this.getPlacements().filter((p) => p.studentId === studentId);
  }

  static getPlacementsByIndustry(industryId: string): Placement[] {
    return this.getPlacements().filter((p) => p.industryId === industryId);
  }

  static savePlacement(placement: Placement): void {
    const list = this.getPlacements();
    const idx = list.findIndex((p) => p.id === placement.id);
    const updated = { ...placement, updatedAt: new Date().toISOString() };
    if (idx >= 0) {
      list[idx] = updated;
    } else {
      list.unshift(updated);
    }
    setToStorage(STORAGE_KEYS.PLACEMENTS, list);
  }

  static savePlacements(placements: Placement[]): void {
    setToStorage(STORAGE_KEYS.PLACEMENTS, placements);
  }

  // --- Phase 13: Notifications (notifications/{notificationId}) ---
  static getNotifications(): AppNotification[] {
    return getFromStorage<AppNotification[]>(STORAGE_KEYS.NOTIFICATIONS, []);
  }

  static getNotificationsByRecipient(recipientId: string): AppNotification[] {
    return this.getNotifications()
      .filter((n) => n.recipientId === recipientId)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  static getNotificationById(notificationId: string): AppNotification | undefined {
    return this.getNotifications().find((n) => n.id === notificationId);
  }

  static saveNotification(notification: AppNotification): void {
    const list = this.getNotifications();
    const idx = list.findIndex((n) => n.id === notification.id);
    if (idx >= 0) {
      list[idx] = notification;
    } else {
      list.unshift(notification);
    }
    setToStorage(STORAGE_KEYS.NOTIFICATIONS, list);
  }

  static saveNotifications(notifications: AppNotification[]): void {
    setToStorage(STORAGE_KEYS.NOTIFICATIONS, notifications);
  }

  static markNotificationRead(notificationId: string, recipientId: string): AppNotification | undefined {
    const list = this.getNotifications();
    const idx = list.findIndex((n) => n.id === notificationId);
    if (idx >= 0) {
      const target = list[idx];
      if (target.recipientId !== recipientId) {
        throw new Error('Unauthorized: Cannot mark another user\'s notification as read.');
      }
      const updated: AppNotification = {
        ...target,
        isRead: true,
        readAt: new Date().toISOString(),
      };
      list[idx] = updated;
      setToStorage(STORAGE_KEYS.NOTIFICATIONS, list);
      return updated;
    }
    return undefined;
  }

  static markAllNotificationsRead(recipientId: string): number {
    const list = this.getNotifications();
    let updatedCount = 0;
    const nowIso = new Date().toISOString();
    const updated = list.map((n) => {
      if (n.recipientId === recipientId && !n.isRead) {
        updatedCount += 1;
        return {
          ...n,
          isRead: true,
          readAt: nowIso,
        };
      }
      return n;
    });
    if (updatedCount > 0) {
      setToStorage(STORAGE_KEYS.NOTIFICATIONS, updated);
    }
    return updatedCount;
  }

  // --- Generic Persistence Helpers ---
  static getData<T>(collectionKey: string): T[] {
    const key = `skillbridge_${collectionKey}`;
    return getFromStorage<T[]>(key, []);
  }

  static saveData<T>(collectionKey: string, data: T[]): void {
    const key = `skillbridge_${collectionKey}`;
    setToStorage(key, data);
  }

  static clearAll(): void {
    this.clear();
  }

  static clear(): void {
    if (typeof localStorage !== 'undefined') {
      localStorage.clear();
    }
    for (const key of Object.keys(memoryStore)) {
      delete memoryStore[key];
    }
  }
}
