/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { Suspense, useEffect, useState } from 'react';
import { Loader2, Shield, ShieldCheck } from 'lucide-react';
import { BrandMark } from './components/common/BrandMark';
import { AppLayout } from './components/common/layout/AppLayout';
import { ErrorBoundary } from './components/common/ErrorBoundary';
import { SkillPassportModal } from './components/common/SkillPassportModal';

const CandidateComparisonMatrix = React.lazy(() =>
  import('./components/industry/CandidateComparisonMatrix').then((m) => ({
    default: m.CandidateComparisonMatrix,
  }))
);
const IndustryCandidatePipeline = React.lazy(() =>
  import('./components/industry/IndustryCandidatePipeline').then((m) => ({
    default: m.IndustryCandidatePipeline,
  }))
);
const IndustryDashboard = React.lazy(() =>
  import('./components/industry/IndustryDashboard').then((m) => ({
    default: m.IndustryDashboard,
  }))
);
const OpportunityApplicationsView = React.lazy(() =>
  import('./components/industry/OpportunityApplicationsView').then((m) => ({
    default: m.OpportunityApplicationsView,
  }))
);
const InstitutionDashboard = React.lazy(() =>
  import('./components/institution/InstitutionDashboard').then((m) => ({
    default: m.InstitutionDashboard,
  }))
);
const StudentApplicationsView = React.lazy(() =>
  import('./components/student/StudentApplicationsView').then((m) => ({
    default: m.StudentApplicationsView,
  }))
);
const StudentAssessmentsView = React.lazy(() =>
  import('./components/student/StudentAssessmentsView').then((m) => ({
    default: m.StudentAssessmentsView,
  }))
);
const StudentCertificationsView = React.lazy(() =>
  import('./components/student/StudentCertificationsView').then((m) => ({
    default: m.StudentCertificationsView,
  }))
);
const LearningDashboard = React.lazy(() =>
  import('./components/learning/LearningDashboard').then((m) => ({
    default: m.LearningDashboard,
  }))
);
const StudentDashboard = React.lazy(() =>
  import('./components/student/StudentDashboard').then((m) => ({
    default: m.StudentDashboard,
  }))
);
const StudentOpportunitiesView = React.lazy(() =>
  import('./components/student/StudentOpportunitiesView').then((m) => ({
    default: m.StudentOpportunitiesView,
  }))
);
const StudentProfileView = React.lazy(() =>
  import('./components/student/StudentProfileView').then((m) => ({
    default: m.StudentProfileView,
  }))
);
const StudentSkillIntelligence = React.lazy(() =>
  import('./components/student/StudentSkillIntelligence').then((m) => ({
    default: m.StudentSkillIntelligence,
  }))
);
const StudentPassportManager = React.lazy(() =>
  import('./components/passport/StudentPassportManager').then((m) => ({
    default: m.StudentPassportManager,
  }))
);
const PublicPassportView = React.lazy(() =>
  import('./components/passport/PublicPassportView').then((m) => ({
    default: m.PublicPassportView,
  }))
);
const StudentMentorDiscoveryView = React.lazy(() =>
  import('./components/student/StudentMentorDiscoveryView').then((m) => ({
    default: m.StudentMentorDiscoveryView,
  }))
);
const StudentMentorshipDashboard = React.lazy(() =>
  import('./components/student/StudentMentorshipDashboard').then((m) => ({
    default: m.StudentMentorshipDashboard,
  }))
);
const StudentCareerDashboard = React.lazy(() =>
  import('./components/student/StudentCareerDashboard').then((m) => ({
    default: m.StudentCareerDashboard,
  }))
);
const StudentPlacementsView = React.lazy(() =>
  import('./components/student/StudentPlacementsView').then((m) => ({
    default: m.StudentPlacementsView,
  }))
);
const StudentAnalyticsView = React.lazy(() =>
  import('./components/student/StudentAnalyticsView').then((m) => ({
    default: m.StudentAnalyticsView,
  }))
);
const IndustryMentorshipDashboard = React.lazy(() =>
  import('./components/industry/IndustryMentorshipDashboard').then((m) => ({
    default: m.IndustryMentorshipDashboard,
  }))
);
const IndustryAnalyticsView = React.lazy(() =>
  import('./components/industry/IndustryAnalyticsView').then((m) => ({
    default: m.IndustryAnalyticsView,
  }))
);
const InstitutionFacultyCollaborationsView = React.lazy(() =>
  import('./components/institution/InstitutionFacultyCollaborationsView').then((m) => ({
    default: m.InstitutionFacultyCollaborationsView,
  }))
);
const LoginPage = React.lazy(() =>
  import('./components/auth/LoginPage').then((m) => ({ default: m.LoginPage }))
);
const RegisterPage = React.lazy(() =>
  import('./components/auth/RegisterPage').then((m) => ({ default: m.RegisterPage }))
);
const ForgotPasswordPage = React.lazy(() =>
  import('./components/auth/ForgotPasswordPage').then((m) => ({ default: m.ForgotPasswordPage }))
);
const LandingPage = React.lazy(() =>
  import('./pages/public/LandingPage').then((m) => ({ default: m.LandingPage }))
);
const AdminPortal = React.lazy(() =>
  import('./pages/admin/AdminPortal').then((m) => ({ default: m.AdminPortal }))
);

const PrivacyPolicyPage = React.lazy(() =>
  import('./pages/public/PrivacyPolicyPage').then((m) => ({ default: m.PrivacyPolicyPage }))
);
const TermsPage = React.lazy(() =>
  import('./pages/public/TermsPage').then((m) => ({ default: m.TermsPage }))
);
const AboutPage = React.lazy(() =>
  import('./pages/public/AboutPage').then((m) => ({ default: m.AboutPage }))
);
const ContactSupportPage = React.lazy(() =>
  import('./pages/public/ContactSupportPage').then((m) => ({ default: m.ContactSupportPage }))
);
import { AUTHORIZED_ADMIN_UID } from './constants/auth';
import { ApplicationService } from './services/applicationService';
import { AssessmentService } from './services/assessmentService';
import { OpportunityService } from './services/opportunityService';
import { RecruitmentService } from './services/recruitmentService';
import { StudentService } from './services/studentService';
import { SkillBridgeStorage } from './services/storageService';
import { FirestoreDataService } from './lib/firestoreService';
import { Application, ApplicationStatus } from './types/application';
import { Opportunity, OpportunityStatus, normalizeOpportunity } from './types/opportunity';
import { Student, UserRole } from './types/user';
const MessagingView = React.lazy(() =>
  import('./components/common/MessagingView').then((m) => ({ default: m.MessagingView }))
);
const DiscoverView = React.lazy(() =>
  import('./components/search/DiscoverView').then((m) => ({ default: m.DiscoverView }))
);
import { UnauthorizedView } from './components/common/UnauthorizedView';
import { useFirebaseAuth } from './context/AuthContext';

export default function App() {
  const { currentUser, customRole, loading: authLoading, logout } = useFirebaseAuth();

  const effectiveRole: UserRole | null = currentUser ? customRole : null;

  const [activeTab, setActiveTab] = useState<string>('dashboard');
  const [accessRestricted, setAccessRestricted] = useState<boolean>(false);

  // Loaded data state
  const [student, setStudent] = useState<Student>(StudentService.getCurrentStudent());
  const [allStudents, setAllStudents] = useState<Student[]>(StudentService.getAllStudents());
  const [opportunities, setOpportunities] = useState<Opportunity[]>(
    OpportunityService.getOpportunities()
  );
  const [applications, setApplications] = useState<Application[]>(
    ApplicationService.getApplications()
  );
  const [assessments, setAssessments] = useState(AssessmentService.getAssessments());

  // Assessment view mode state for deep linking
  const [assessmentMode, setAssessmentMode] = useState<
    'catalog' | 'instructions' | 'taking' | 'result' | 'history'
  >('catalog');
  const [assessmentIdParam, setAssessmentIdParam] = useState<string | undefined>(undefined);
  const [selectedOpportunityId, setSelectedOpportunityId] = useState<string | undefined>(undefined);
  const [selectedIndustryOppId, setSelectedIndustryOppId] = useState<string | undefined>(undefined);
  const [selectedLearningResourceId, setSelectedLearningResourceId] = useState<string | undefined>(undefined);
  const [publicPassportStudentId, setPublicPassportStudentId] = useState<string | null>(null);

  // Passport modal state
  const [isPassportOpen, setIsPassportOpen] = useState(false);
  const [passportStudent, setPassportStudent] = useState<Student>(student);

  // Sync active student with passport student when opened from header/student view
  const handleOpenPassport = (targetStudent?: Student) => {
    setPassportStudent(targetStudent || student);
    setIsPassportOpen(true);
  };

  const [currentRoutePath, setCurrentRoutePath] = useState<string>(
    typeof window !== 'undefined' ? window.location.pathname : '/'
  );
  const [showAuthModal, setShowAuthModal] = useState<boolean>(false);

  // Synchronize route paths (e.g. /login, /forgot-password, /passport/:studentId, /student/passport, /student/opportunities)
  useEffect(() => {
    const syncRouteFromPath = () => {
      const path = window.location.pathname;
      setCurrentRoutePath(path);

      if (path === '/' || path === '/login' || path === '/forgot-password' || path === '/register') {
        return;
      }

      if (path.startsWith('/admin')) {
        setActiveTab('admin-portal');
        return;
      }

      // Public passport route: /passport/:studentId
      if (path.startsWith('/passport/')) {
        const match = path.match(/\/passport\/([^/?#]+)/);
        if (match && match[1]) {
          setPublicPassportStudentId(match[1]);
          return;
        }
      }
      setPublicPassportStudentId(null);

      if (path.includes('/student/passport')) {
        setActiveTab('passport');
      } else if (path.includes('/student/opportunities')) {
        setActiveTab('opportunities');
        const match = path.match(/\/student\/opportunities\/([^/?#]+)/);
        if (match && match[1]) {
          setSelectedOpportunityId(match[1]);
        } else {
          setSelectedOpportunityId(undefined);
        }
      } else if (path.includes('/student/learning')) {
        setActiveTab('learning');
        const match = path.match(/\/student\/learning\/([^/?#]+)/);
        if (match && match[1]) {
          setSelectedLearningResourceId(match[1]);
        } else {
          setSelectedLearningResourceId(undefined);
        }
      } else if (path.includes('/student/skill-intelligence')) {
        setActiveTab('intelligence');
      } else if (path.includes('/student/career')) {
        setActiveTab('student-career');
      } else if (path.includes('/student/assessment-history')) {
        setActiveTab('assessments');
        setAssessmentMode('history');
      } else if (path.includes('/student/assessments')) {
        setActiveTab('assessments');
        setAssessmentMode('catalog');
      } else if (path.includes('/student/applications')) {
        setActiveTab('applications');
      } else if (path.includes('/student/placements')) {
        setActiveTab('student-placements');
      } else if (path.includes('/student/profile')) {
        setActiveTab('profile');
      } else if (path.includes('/student/analytics')) {
        setActiveTab('student-analytics');
      } else if (path.includes('/student/mentors')) {
        setActiveTab('student-mentors');
      } else if (path.includes('/student/mentorship')) {
        setActiveTab('student-mentorship');
      } else if (path.includes('/industry/opportunities') && path.includes('/applications')) {
        setActiveTab('opportunity-candidates');
        const match = path.match(/\/industry\/opportunities\/([^/?#]+)\/applications/);
        if (match && match[1]) {
          setSelectedIndustryOppId(match[1]);
        }
      } else if (path.includes('/industry/mentorship')) {
        setActiveTab('industry-mentorship');
      } else if (path.includes('/industry/analytics')) {
        setActiveTab('industry-analytics');
      } else if (path.includes('/industry/recruitment')) {
        setActiveTab('industry-dashboard');
      } else if (path.includes('/industry/pipeline')) {
        setActiveTab('industry-pipeline');
      } else if (path.includes('/industry/matrix')) {
        setActiveTab('industry-matrix');
      } else if (path.includes('/student/certifications')) {
        setActiveTab('certifications');
      } else if (path.includes('/student/dashboard')) {
        setActiveTab('dashboard');
      } else if (path.includes('/institution/collaborations')) {
        setActiveTab('institution-collaborations');
      } else if (path.includes('/institution/readiness')) {
        setActiveTab('inst-readiness');
      } else if (path.includes('/institution/skills')) {
        setActiveTab('inst-skills');
      } else if (path.includes('/institution/gaps')) {
        setActiveTab('inst-gaps');
      } else if (path.includes('/institution/demand')) {
        setActiveTab('inst-demand');
      } else if (path.includes('/institution/supply-demand')) {
        setActiveTab('inst-supply-demand');
      } else if (path.includes('/institution/internships')) {
        setActiveTab('inst-internships');
      } else if (path.includes('/institution/applications')) {
        setActiveTab('inst-applications');
      } else if (path.includes('/institution/recruitment')) {
        setActiveTab('inst-recruitment');
      } else if (path.includes('/institution/placements')) {
        setActiveTab('inst-placements');
      } else if (path.includes('/institution/learning')) {
        setActiveTab('inst-learning');
      } else if (path.includes('/institution/career-targets')) {
        setActiveTab('inst-career-targets');
      } else if (path.includes('/institution/certifications')) {
        setActiveTab('inst-certifications');
      } else if (path.includes('/institution/dashboard') || path.includes('/institution')) {
        setActiveTab('inst-overview');
      } else if (path.includes('/discover')) {
        setActiveTab('discover');
      } else if (path.includes('/messages')) {
        setActiveTab('messages');
      }
    };

    syncRouteFromPath();
    window.addEventListener('popstate', syncRouteFromPath);
    return () => window.removeEventListener('popstate', syncRouteFromPath);
  }, []);

  // Redirect root path to appropriate dashboard based on role
  useEffect(() => {
    if ((currentRoutePath === '/' || currentRoutePath === '/login') && currentUser && customRole) {
      if (customRole === 'STUDENT') {
        window.history.replaceState(null, '', '/student/dashboard');
        setCurrentRoutePath('/student/dashboard');
        setActiveTab('dashboard');
      } else if (customRole === 'INDUSTRY') {
        window.history.replaceState(null, '', '/industry/recruitment');
        setCurrentRoutePath('/industry/recruitment');
        setActiveTab('industry-dashboard');
      } else if (customRole === 'INSTITUTION') {
        window.history.replaceState(null, '', '/institution/dashboard');
        setCurrentRoutePath('/institution/dashboard');
        setActiveTab('inst-overview');
      } else if (customRole === 'ADMIN') {
        window.history.replaceState(null, '', '/admin');
        setCurrentRoutePath('/admin');
        setActiveTab('admin-portal');
      } else if (String(customRole).startsWith('PENDING_')) {
        window.history.replaceState(null, '', '/account-pending');
        setCurrentRoutePath('/account-pending');
      }
    }
  }, [currentRoutePath, currentUser, customRole]);

  // Route Protection Logic
  useEffect(() => {
    if (!currentUser || !customRole) return;
    const path = currentRoutePath;
    let isBlocked = false;
    
    if (customRole === 'STUDENT' && (path.startsWith('/industry') || path.startsWith('/institution') || path.startsWith('/admin'))) {
      isBlocked = true;
    } else if (customRole === 'INDUSTRY' && (path.startsWith('/student') || path.startsWith('/institution') || path.startsWith('/admin'))) {
      isBlocked = true;
    } else if (customRole === 'INSTITUTION' && (path.startsWith('/student') || path.startsWith('/industry') || path.startsWith('/admin'))) {
      isBlocked = true;
    }
    
    setAccessRestricted(isBlocked);
  }, [currentRoutePath, currentUser, customRole]);

  const [workflowError, setWorkflowError] = useState('');
  useEffect(() => {
    let active = true;
    if (!currentUser?.uid) {
      setStudent(StudentService.getCurrentStudent());
      return () => { active = false; };
    }
    if (customRole === 'STUDENT') {
      const uid = currentUser.uid;
      const fallbackStudent = {
        ...StudentService.getCurrentStudent(),
        uid,
        fullName: currentUser.displayName || '',
        email: currentUser.email || '',
        profilePhotoUrl: currentUser.photoURL || '',
      };
      SkillBridgeStorage.cacheStudent(fallbackStudent);
      setStudent(fallbackStudent);
      StudentService.getStudentProfile(uid).then(profile => {
        if (active && profile) {
          const hydrated = { ...fallbackStudent, ...profile, uid };
          SkillBridgeStorage.cacheStudent(hydrated);
          setStudent(hydrated);
        }
      }).catch(error => { if (active) setWorkflowError(error.message); });
    }
    return () => { active = false; };
  }, [currentUser?.uid, customRole]);

  // Subscribe to real-time updates if connected to Firestore
  useEffect(() => {
    setApplications([]);
    setOpportunities([]);
    setWorkflowError('');
    if (!currentUser?.uid || !customRole || !['STUDENT', 'INDUSTRY', 'INSTITUTION', 'ADMIN'].includes(customRole)) {
      return;
    }
    const unsubApps = FirestoreDataService.subscribeToApplications(currentUser.uid, customRole, (remoteApps) => {
      if (Array.isArray(remoteApps)) {
        setApplications(remoteApps);
      }
    });

    const unsubOpps =
      customRole === 'STUDENT' || customRole === 'INSTITUTION'
        ? FirestoreDataService.subscribeToPublishedOpportunities((remoteOpps) => {
            if (Array.isArray(remoteOpps)) {
              setOpportunities(remoteOpps);
            }
          })
        : FirestoreDataService.subscribeToOpportunities(currentUser.uid, customRole, (remoteOpps) => {
            if (Array.isArray(remoteOpps)) {
              setOpportunities(remoteOpps);
            }
          });

    return () => {
      if (unsubApps) unsubApps();
      if (unsubOpps) unsubOpps();
    };
  }, [currentUser?.uid, customRole]);

  const handleProfileUpdated = (updatedStudent: Student) => {
    setStudent(updatedStudent);
    setAllStudents(StudentService.getAllStudents());
  };

  const handleCreateOpportunity = async (
    data: Omit<Opportunity, 'id' | 'createdAt' | 'updatedAt' | 'appliedCount'>
  ) => {
    if (!currentUser) throw new Error('Sign in to publish an opportunity.');
    const now = new Date().toISOString();
    await FirestoreDataService.writeOpportunity(normalizeOpportunity({
      ...data, industryId: currentUser.uid, id: crypto.randomUUID(), appliedCount: 0,
      createdAt: now, updatedAt: now,
    }));
  };

  const handleToggleOpportunityStatus = async (id: string, status: OpportunityStatus) => {
    setWorkflowError('');
    try {
      await FirestoreDataService.setOpportunityStatus(id, status);
    } catch (error) {
      setWorkflowError(error instanceof Error ? error.message : 'Unable to update posting.');
    }
  };

  const handleApplicationStatusChange = async (id: string, status: ApplicationStatus, notes?: string) => {
    setWorkflowError('');
    try {
      if (applications.find(app => app.id === id)?.status === status) return;
      await RecruitmentService.changeRemoteStatus(id, status, notes);
    } catch (error) {
      setWorkflowError(error instanceof Error ? error.message : 'Unable to update application.');
    }
  };

  if (authLoading) {
    return (
      <div className="min-h-screen bg-[#F8FBFE] flex flex-col items-center justify-center p-4 text-[#15243D]">
        <div className="flex flex-col items-center text-center">
          <div className="w-12 h-12 rounded-lg bg-white border border-[#DBE8F7] shadow-2xs flex items-center justify-center mb-4 text-[#1457D9]">
            <Loader2 className="w-6 h-6 animate-spin text-[#1457D9]" />
          </div>
          <span className="text-xs font-semibold text-[#1457D9] mb-1">SkillBridge</span>
          <p className="text-sm font-medium text-[#52627A]">Verifying session...</p>
        </div>
      </div>
    );
  }

  // Public Informational & Legal Pages (accessible whether signed in or signed out)
  const routeFallback = (
    <div className="min-h-screen bg-[#F8FBFE] flex items-center justify-center p-6">
      <Loader2 className="w-6 h-6 animate-spin text-[#1457D9]" />
    </div>
  );

  if (currentRoutePath === '/privacy-policy' || currentRoutePath === '/privacy') {
    return (
      <Suspense fallback={routeFallback}>
        <PrivacyPolicyPage />
      </Suspense>
    );
  }
  if (currentRoutePath === '/terms-and-conditions' || currentRoutePath === '/terms') {
    return (
      <Suspense fallback={routeFallback}>
        <TermsPage />
      </Suspense>
    );
  }
  if (currentRoutePath === '/about') {
    return (
      <Suspense fallback={routeFallback}>
        <AboutPage />
      </Suspense>
    );
  }
  if (currentRoutePath === '/contact') {
    return (
      <Suspense fallback={routeFallback}>
        <ContactSupportPage />
      </Suspense>
    );
  }

  // Enforce unauthenticated user gate (unless they are on public pages)
  const isPublicRoute =
    currentRoutePath === '/' ||
    currentRoutePath === '/forgot-password' ||
    currentRoutePath === '/login' ||
    currentRoutePath === '/register' ||
    currentRoutePath === '/privacy-policy' ||
    currentRoutePath === '/terms-and-conditions' ||
    currentRoutePath === '/privacy' ||
    currentRoutePath === '/terms' ||
    currentRoutePath === '/about' ||
    currentRoutePath === '/contact' ||
    currentRoutePath.startsWith('/passport/');

  const handleNavigate = (path: string) => {
    window.history.pushState(null, '', path);
    setCurrentRoutePath(path);
    window.dispatchEvent(new Event('popstate'));
  };

  // If unauthenticated, route between public pages or show login
  if (!currentUser) {
    return (
      <Suspense fallback={routeFallback}>
        {currentRoutePath === '/' ? (
          <LandingPage onNavigate={handleNavigate} />
        ) : currentRoutePath === '/register' ? (
          <RegisterPage onNavigate={handleNavigate} />
        ) : currentRoutePath === '/forgot-password' ? (
          <ForgotPasswordPage onNavigateLogin={() => handleNavigate('/login')} />
        ) : publicPassportStudentId ? (
          <PublicPassportView
            studentId={publicPassportStudentId}
            onBackToApp={() => {
              window.history.pushState(null, '', '/');
              setPublicPassportStudentId(null);
              setActiveTab('dashboard');
            }}
          />
        ) : (
          <LoginPage onNavigate={handleNavigate} />
        )}
      </Suspense>
    );
  }

  // Intercept ROLE_CONFLICT
  if (currentUser && customRole === 'ROLE_CONFLICT' as any) {
    return (
      <div className="min-h-screen bg-[#F8FBFE] flex flex-col items-center justify-center p-4 text-[#15243D]">
        <div className="max-w-md w-full bg-white rounded-[10px] p-8 border border-rose-200 text-center shadow-xs">
          <div className="w-12 h-12 rounded-lg bg-rose-50 border border-rose-200 mx-auto flex items-center justify-center mb-5">
            <Shield className="w-6 h-6 text-rose-600" />
          </div>
          <h2 className="text-xl font-bold text-[#15243D] mb-2">Account Configuration Error</h2>
          <p className="text-sm text-[#52627A] mb-6 leading-relaxed">
            Your account has conflicting role profiles. Access has been paused until the role assignment is resolved.
          </p>
          <button
            type="button"
            onClick={() => { logout?.() }}
            className="px-4 py-2 bg-white hover:bg-[#F1F6FC] text-[#15243D] border border-[#DBE8F7] rounded-lg text-sm font-semibold transition-colors cursor-pointer"
          >
            Sign Out
          </button>
        </div>
      </div>
    );
  }

  // Intercept PENDING states globally so they cannot access the main application framework
  if (currentRoutePath === '/account-pending' || (currentUser && (customRole === 'PENDING_INDUSTRY' as any || customRole === 'PENDING_INSTITUTION' as any))) {
    return (
      <div className="min-h-screen bg-[#F8FBFE] flex flex-col items-center justify-center p-4 text-[#15243D]">
        <div className="max-w-md w-full bg-white rounded-[10px] p-8 border border-[#DBE8F7] text-center shadow-xs">
          <div className="flex justify-center mb-5">
            <BrandMark size={40} />
          </div>
          <div className="w-12 h-12 rounded-lg bg-amber-50 border border-amber-200 mx-auto flex items-center justify-center mb-4">
            <ShieldCheck className="w-6 h-6 text-amber-700" />
          </div>
          <h2 className="text-xl font-bold text-[#15243D] mb-2">Account Pending Verification</h2>
          <p className="text-sm text-[#52627A] mb-6 leading-relaxed">
            Your organization account is currently under review by the administration team. Access to your portal will be enabled once verification is complete.
          </p>
          <button
            type="button"
            onClick={() => { logout?.() }}
            className="px-4 py-2 bg-[#1457D9] hover:bg-[#1048B8] text-white rounded-lg text-sm font-semibold transition-colors cursor-pointer"
          >
            Sign Out
          </button>
        </div>
      </div>
    );
  }

  // Intercept missing roles globally (except for public routes)
  if (currentUser && !['STUDENT', 'INDUSTRY', 'INSTITUTION', 'ADMIN'].includes(customRole || '') && !isPublicRoute) {
    return (
      <div className="min-h-screen bg-[#F8FBFE] flex flex-col items-center justify-center p-4 text-[#15243D]">
        <div className="max-w-md w-full bg-white rounded-[10px] p-8 border border-[#DBE8F7] text-center shadow-xs">
          <p className="text-sm font-medium text-[#52627A] mb-6">Account configuration is incomplete or your role is still initializing.</p>
          <button
            type="button"
            onClick={() => { logout?.() }}
            className="px-4 py-2 bg-white hover:bg-[#F1F6FC] text-[#15243D] border border-[#DBE8F7] rounded-lg font-semibold text-sm transition-colors cursor-pointer"
          >
            Sign Out
          </button>
        </div>
      </div>
    );
  }

  // Platform Admin Portal: Renders full administrative interface with security guard
  if (currentRoutePath.startsWith('/admin') || (currentUser && customRole === 'ADMIN' && currentUser.uid === AUTHORIZED_ADMIN_UID)) {
    return (
      <Suspense fallback={routeFallback}>
        <AdminPortal onNavigateHome={handleNavigate} />
      </Suspense>
    );
  }

  if (currentRoutePath === '/register') {
    return (
      <Suspense fallback={routeFallback}>
        <RegisterPage onNavigate={handleNavigate} />
      </Suspense>
    );
  }

  if (currentRoutePath === '/forgot-password') {
    return (
      <Suspense fallback={routeFallback}>
        <ForgotPasswordPage onNavigateLogin={() => handleNavigate('/login')} />
      </Suspense>
    );
  }

  if (publicPassportStudentId) {
    return (
      <Suspense fallback={routeFallback}>
        <PublicPassportView
          studentId={publicPassportStudentId}
          onBackToApp={() => {
            window.history.pushState(null, '', '/');
            setPublicPassportStudentId(null);
            setActiveTab('dashboard');
          }}
        />
      </Suspense>
    );
  }

  const handleAppTabChange = (tab: string) => {
    setActiveTab(tab);
    if (effectiveRole === 'STUDENT') {
      if (tab === 'dashboard') {
        window.history.replaceState(null, '', '/student/dashboard');
      } else if (tab === 'intelligence') {
        window.history.replaceState(null, '', '/student/skill-intelligence');
      } else if (tab === 'student-career') {
        window.history.replaceState(null, '', '/student/career');
      } else if (tab === 'assessments') {
        window.history.replaceState(null, '', '/student/assessments');
      } else if (tab === 'opportunities') {
        setSelectedOpportunityId(undefined);
        window.history.replaceState(null, '', '/student/opportunities');
      } else if (tab === 'applications') {
        window.history.replaceState(null, '', '/student/applications');
      } else if (tab === 'student-placements') {
        window.history.replaceState(null, '', '/student/placements');
      } else if (tab === 'learning') {
        setSelectedLearningResourceId(undefined);
        window.history.replaceState(null, '', '/student/learning');
      } else if (tab === 'profile') {
        window.history.replaceState(null, '', '/student/profile');
      } else if (tab === 'passport') {
        window.history.replaceState(null, '', '/student/passport');
      } else if (tab === 'certifications') {
        window.history.replaceState(null, '', '/student/certifications');
      } else if (tab === 'student-mentors') {
        window.history.replaceState(null, '', '/student/mentors');
      } else if (tab === 'student-mentorship') {
        window.history.replaceState(null, '', '/student/mentorship');
      } else if (tab === 'discover') {
        window.history.replaceState(null, '', '/discover');
      } else if (tab === 'messages') {
        window.history.replaceState(null, '', '/messages');
      }
    } else if (effectiveRole === 'INDUSTRY') {
      if (tab === 'industry-mentorship') {
        window.history.replaceState(null, '', '/industry/mentorship');
      } else if (tab === 'industry-dashboard' || tab === 'industry-postings') {
        window.history.replaceState(null, '', '/industry/recruitment');
      } else if (tab === 'industry-pipeline') {
        window.history.replaceState(null, '', '/industry/pipeline');
      } else if (tab === 'industry-matrix') {
        window.history.replaceState(null, '', '/industry/matrix');
      } else if (tab === 'industry-analytics') {
        window.history.replaceState(null, '', '/industry/analytics');
      } else if (tab === 'discover') {
        window.history.replaceState(null, '', '/discover');
      } else if (tab === 'messages') {
        window.history.replaceState(null, '', '/messages');
      }
    } else if (effectiveRole === 'INSTITUTION') {
      const nextPath =
        tab === 'institution-collaborations' ? '/institution/collaborations'
        : tab === 'inst-readiness' ? '/institution/readiness'
        : tab === 'inst-skills' ? '/institution/skills'
        : tab === 'inst-gaps' ? '/institution/gaps'
        : tab === 'inst-demand' ? '/institution/demand'
        : tab === 'inst-supply-demand' ? '/institution/supply-demand'
        : tab === 'inst-internships' ? '/institution/internships'
        : tab === 'inst-applications' ? '/institution/applications'
        : tab === 'inst-recruitment' ? '/institution/recruitment'
        : tab === 'inst-placements' ? '/institution/placements'
        : tab === 'inst-learning' ? '/institution/learning'
        : tab === 'inst-career-targets' ? '/institution/career-targets'
        : tab === 'inst-certifications' ? '/institution/certifications'
        : tab === 'discover' ? '/discover'
        : tab === 'messages' ? '/messages'
        : '/institution/dashboard';
      if (window.location.pathname !== nextPath) {
        window.history.pushState(null, '', nextPath);
        setCurrentRoutePath(nextPath);
      }
    }
  };

  return (
    <AppLayout
      activeRole={effectiveRole || 'STUDENT'}
      activeTab={activeTab}
      onTabChange={handleAppTabChange}
      onOpenPassport={() => handleOpenPassport(student)}
      onNavigate={(actionUrl) => {
        if (!actionUrl) return;
        if (actionUrl.includes('/student/opportunities')) {
          setActiveTab('opportunities');
        } else if (actionUrl.includes('/student/applications')) {
          setActiveTab('applications');
        } else if (actionUrl.includes('/student/mentorship')) {
          setActiveTab('student-mentorship');
        } else if (actionUrl.includes('/student/learning')) {
          setActiveTab('learning');
        } else if (actionUrl.includes('/student/career')) {
          setActiveTab('student-career');
        } else if (actionUrl.includes('/industry/opportunities') || actionUrl.includes('/industry/recruitment')) {
          setActiveTab('industry-dashboard');
        } else if (actionUrl.includes('/industry/mentorship')) {
          setActiveTab('industry-mentorship');
        }
        window.history.pushState(null, '', actionUrl);
      }}
      applicationsCount={applications.filter((a) => a.studentId === student.uid).length}
    >
      {workflowError && (
        <div role="alert" className="rounded-lg bg-rose-50 border border-rose-200 px-4 py-2.5 text-sm font-medium text-rose-800">
          {workflowError}
        </div>
      )}
      <ErrorBoundary fallbackTitle="Module View Error" fallbackMessage="An issue occurred loading this module view. You can reload the section safely.">
        <Suspense
          fallback={
            <div className="min-h-[300px] flex items-center justify-center p-6">
              <Loader2 className="w-6 h-6 animate-spin text-[#1457D9]" />
            </div>
          }
        >
        {accessRestricted ? (
          <UnauthorizedView userRole={effectiveRole} />
        ) : (
          <>

        {/* STUDENT VIEWS */}
        {effectiveRole === 'STUDENT' && (
          <>
            {activeTab === 'dashboard' && (
              <StudentDashboard
                student={student}
                opportunities={opportunities}
                applications={applications.filter((a) => a.studentId === student.uid)}
                onNavigate={setActiveTab}
                onOpenPassport={() => handleOpenPassport(student)}
              />
            )}

            {activeTab === 'profile' && (
              <StudentProfileView
                student={student}
                onProfileUpdated={handleProfileUpdated}
                onOpenPassport={() => handleOpenPassport(student)}
                onNavigateToAssessments={() => setActiveTab('assessments')}
              />
            )}

            {activeTab === 'student-career' && (
              <StudentCareerDashboard
                student={student}
                onNavigateToOpportunity={(oppId) => {
                  setSelectedOpportunityId(oppId);
                  setActiveTab('opportunities');
                  window.history.pushState(null, '', `/student/opportunities/${oppId}`);
                }}
                onNavigateToLearning={(resId) => {
                  setSelectedLearningResourceId(resId);
                  setActiveTab('learning');
                  window.history.replaceState(null, '', '/student/learning');
                }}
              />
            )}

            {activeTab === 'intelligence' && (
              <StudentSkillIntelligence
                student={student}
                opportunities={opportunities}
                onNavigateToAssessments={(mode, assessmentId) => {
                  if (mode) setAssessmentMode(mode);
                  if (assessmentId) setAssessmentIdParam(assessmentId);
                  setActiveTab('assessments');
                  if (mode === 'history') {
                    window.history.replaceState(null, '', '/student/assessment-history');
                  } else {
                    window.history.replaceState(null, '', '/student/assessments');
                  }
                }}
                onNavigateToProfile={() => {
                  setActiveTab('profile');
                  window.history.replaceState(null, '', '/student/profile');
                }}
                onNavigateToAssessmentHistory={() => {
                  setAssessmentMode('history');
                  setActiveTab('assessments');
                  window.history.replaceState(null, '', '/student/assessment-history');
                }}
              />
            )}

            {activeTab === 'assessments' && (
              <StudentAssessmentsView
                student={student}
                assessments={assessments}
                initialMode={assessmentMode}
                initialAssessmentId={assessmentIdParam}
                onProfileUpdated={handleProfileUpdated}
              />
            )}

            {activeTab === 'opportunities' && (
              <StudentOpportunitiesView
                student={student}
                opportunities={opportunities}
                applications={applications}
                initialOpportunityId={selectedOpportunityId}
                onNavigateToCatalog={() => setSelectedOpportunityId(undefined)}
              />
            )}

            {activeTab === 'applications' && (
              <StudentApplicationsView
                applications={applications.filter((a) => a.studentId === student.uid)}
                onNavigateToOpportunities={() => {
                  setActiveTab('opportunities');
                  window.history.replaceState(null, '', '/student/opportunities');
                }}
              />
            )}

            {activeTab === 'student-placements' && (
              <StudentPlacementsView
                student={student}
                onNavigateToOpportunities={() => {
                  setActiveTab('opportunities');
                  window.history.replaceState(null, '', '/student/opportunities');
                }}
              />
            )}

            {activeTab === 'learning' && (
              <LearningDashboard
                student={student}
                opportunities={opportunities}
                initialResourceId={selectedLearningResourceId}
                onNavigateToOpportunity={(oppId) => {
                  setSelectedOpportunityId(oppId);
                  setActiveTab('opportunities');
                  window.history.pushState(null, '', `/student/opportunities/${oppId}`);
                }}
              />
            )}

            {activeTab === 'certifications' && (
              <StudentCertificationsView
                student={student}
                onOpenPassport={() => handleOpenPassport(student)}
              />
            )}

            {activeTab === 'passport' && (
              <StudentPassportManager
                student={student}
                onNavigateToPublic={(targetStudentId) => {
                  window.history.pushState(null, '', `/passport/${targetStudentId}`);
                  setPublicPassportStudentId(targetStudentId);
                }}
              />
            )}

            {activeTab === 'student-analytics' && (
              <StudentAnalyticsView
                student={student}
                onNavigateToGuidance={() => {
                  setActiveTab('student-career');
                  window.history.pushState(null, '', '/student/career');
                }}
                onNavigateToAssessments={() => {
                  setActiveTab('assessments');
                  window.history.pushState(null, '', '/student/assessments');
                }}
              />
            )}

            {activeTab === 'student-mentors' && (
              <StudentMentorDiscoveryView
                student={student}
                onNavigateToMentorships={() => {
                  setActiveTab('student-mentorship');
                  window.history.pushState(null, '', '/student/mentorship');
                }}
              />
            )}

            {activeTab === 'student-mentorship' && (
              <StudentMentorshipDashboard
                student={student}
                onNavigateToDiscoverMentors={() => {
                  setActiveTab('student-mentors');
                  window.history.pushState(null, '', '/student/mentors');
                }}
              />
            )}
          </>
        )}

        {/* INDUSTRY VIEWS (STEP 3 & PHASE 6 RECRUITMENT WORKFLOW & PHASE 10 MENTORSHIP) */}
        {effectiveRole === 'INDUSTRY' && (
          <>
            {activeTab === 'industry-dashboard' && (
              <IndustryDashboard
                opportunities={opportunities}
                applications={applications}
                students={allStudents}
                onNavigate={(tab, oppId) => {
                  if (tab === 'opportunity-candidates' && oppId) {
                    setSelectedIndustryOppId(oppId);
                    setActiveTab('opportunity-candidates');
                    window.history.pushState(null, '', `/industry/opportunities/${oppId}/applications`);
                  } else {
                    setActiveTab(tab);
                    if (tab === 'industry-pipeline') {
                      window.history.pushState(null, '', '/industry/pipeline');
                    } else if (tab === 'industry-matrix') {
                      window.history.pushState(null, '', '/industry/matrix');
                    }
                  }
                }}
                onSaveOpportunity={handleCreateOpportunity}
                onToggleStatus={handleToggleOpportunityStatus}
              />
            )}

            {activeTab === 'industry-mentorship' && (
              <IndustryMentorshipDashboard currentIndustryId={currentUser?.uid || 'ind-cloudscale'} />
            )}

            {activeTab === 'opportunity-candidates' && selectedIndustryOppId && (
              <OpportunityApplicationsView
                opportunityId={selectedIndustryOppId}
                opportunities={opportunities}
                applications={applications}
                students={allStudents}
                onBack={() => {
                  setActiveTab('industry-dashboard');
                  window.history.pushState(null, '', '/industry/recruitment');
                }}
                onStatusChange={handleApplicationStatusChange}
              />
            )}

            {activeTab === 'industry-pipeline' && (
              <IndustryCandidatePipeline
                opportunities={opportunities}
                applications={applications}
                students={allStudents}
                onStatusChange={handleApplicationStatusChange}
              />
            )}

            {activeTab === 'industry-matrix' && (
              <CandidateComparisonMatrix
                opportunities={opportunities}
                applications={applications}
                students={allStudents}
                onSelectApplication={(app) => {
                  setSelectedIndustryOppId(app.opportunityId);
                  setActiveTab('opportunity-candidates');
                  window.history.pushState(null, '', `/industry/opportunities/${app.opportunityId}/applications`);
                }}
              />
            )}

            {activeTab === 'industry-analytics' && (
              <IndustryAnalyticsView industryId={currentUser?.uid || 'ind-cloudscale'} />
            )}

            {activeTab === 'industry-postings' && (
              <IndustryDashboard
                opportunities={opportunities}
                applications={applications}
                students={allStudents}
                onNavigate={(tab, oppId) => {
                  if (tab === 'opportunity-candidates' && oppId) {
                    setSelectedIndustryOppId(oppId);
                    setActiveTab('opportunity-candidates');
                    window.history.pushState(null, '', `/industry/opportunities/${oppId}/applications`);
                  } else {
                    setActiveTab(tab);
                  }
                }}
                onSaveOpportunity={handleCreateOpportunity}
                onToggleStatus={handleToggleOpportunityStatus}
              />
            )}
          </>
        )}

        {/* INSTITUTION VIEWS (3-COLUMN DASHBOARD & MODULE VIEWS) */}
        {effectiveRole === 'INSTITUTION' && activeTab !== 'messages' && activeTab !== 'discover' && (
          <>
            {activeTab === 'institution-collaborations' || activeTab === 'inst-collaborations' ? (
              <div className="space-y-4">
                <div>
                  <a
                    href="/institution/dashboard"
                    onClick={(e) => {
                      e.preventDefault();
                      handleAppTabChange('inst-overview');
                    }}
                    className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#1457D9] hover:text-[#1048B8] hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1457D9] rounded"
                  >
                    <span aria-hidden="true">&larr;</span>
                    <span>Back to Dashboard</span>
                  </a>
                </div>
                <InstitutionFacultyCollaborationsView />
              </div>
            ) : (
              <InstitutionDashboard
                onInspectStudent={(st) => handleOpenPassport(st)}
                onNavigateTab={handleAppTabChange}
                initialSection={
                  activeTab === 'inst-readiness' ? 'readiness'
                  : activeTab === 'inst-gaps' ? 'gaps'
                  : activeTab === 'inst-skills' ? 'skills'
                  : activeTab === 'inst-demand' ? 'demand'
                  : activeTab === 'inst-supply-demand' ? 'supply-demand'
                  : activeTab === 'inst-internships' ? 'internships'
                  : activeTab === 'inst-applications' ? 'pipeline'
                  : activeTab === 'inst-recruitment' ? 'recruitment'
                  : activeTab === 'inst-placements' ? 'placements'
                  : activeTab === 'inst-learning' ? 'learning'
                  : activeTab === 'inst-career-targets' ? 'career-trends'
                  : activeTab === 'inst-certifications' ? 'certifications'
                  : 'overview'
                }
              />
            )}
          </>
        )}
        {activeTab === 'messages' && (
          <div className="space-y-4">
            {effectiveRole === 'INSTITUTION' && (
              <div>
                <a
                  href="/institution/dashboard"
                  onClick={(e) => {
                    e.preventDefault();
                    handleAppTabChange('inst-overview');
                  }}
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#1457D9] hover:text-[#1048B8] hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1457D9] rounded"
                >
                  <span aria-hidden="true">&larr;</span>
                  <span>Back to Dashboard</span>
                </a>
              </div>
            )}
            <MessagingView activeRole={effectiveRole || 'STUDENT'} />
          </div>
        )}
        {activeTab === 'discover' && (
          <div className="space-y-4">
            {effectiveRole === 'INSTITUTION' && (
              <div>
                <a
                  href="/institution/dashboard"
                  onClick={(e) => {
                    e.preventDefault();
                    handleAppTabChange('inst-overview');
                  }}
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#1457D9] hover:text-[#1048B8] hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1457D9] rounded"
                >
                  <span aria-hidden="true">&larr;</span>
                  <span>Back to Dashboard</span>
                </a>
              </div>
            )}
            <DiscoverView activeRole={effectiveRole || 'STUDENT'} />
          </div>
        )}
        
          </>
        )}
        </Suspense>
        </ErrorBoundary>

      {/* Digital Skill Passport Modal */}
      {isPassportOpen && (
        <Suspense fallback={null}>
          <SkillPassportModal
            isOpen={isPassportOpen}
            onClose={() => setIsPassportOpen(false)}
            student={passportStudent}
          />
        </Suspense>
      )}
    </AppLayout>
  );
}
