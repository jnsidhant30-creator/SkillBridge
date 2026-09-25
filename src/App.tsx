/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import { Loader2, Shield, ShieldCheck } from 'lucide-react';
import { Header } from './components/common/Header';
import { ErrorBoundary } from './components/common/ErrorBoundary';
import { SkillPassportModal } from './components/common/SkillPassportModal';
import { CandidateComparisonMatrix } from './components/industry/CandidateComparisonMatrix';
import { IndustryCandidatePipeline } from './components/industry/IndustryCandidatePipeline';
import { IndustryDashboard } from './components/industry/IndustryDashboard';
import { OpportunityApplicationsView } from './components/industry/OpportunityApplicationsView';
import { InstitutionDashboard } from './components/institution/InstitutionDashboard';
import { StudentApplicationsView } from './components/student/StudentApplicationsView';
import { StudentAssessmentsView } from './components/student/StudentAssessmentsView';
import { StudentCertificationsView } from './components/student/StudentCertificationsView';
import { LearningDashboard } from './components/learning/LearningDashboard';
import { StudentDashboard } from './components/student/StudentDashboard';
import { StudentOpportunitiesView } from './components/student/StudentOpportunitiesView';
import { StudentProfileView } from './components/student/StudentProfileView';
import { StudentSkillIntelligence } from './components/student/StudentSkillIntelligence';
import { StudentPassportManager } from './components/passport/StudentPassportManager';
import { PublicPassportView } from './components/passport/PublicPassportView';
import { StudentMentorDiscoveryView } from './components/student/StudentMentorDiscoveryView';
import { StudentMentorshipDashboard } from './components/student/StudentMentorshipDashboard';
import { StudentCareerDashboard } from './components/student/StudentCareerDashboard';
import { StudentPlacementsView } from './components/student/StudentPlacementsView';
import { StudentAnalyticsView } from './components/student/StudentAnalyticsView';
import { IndustryMentorshipDashboard } from './components/industry/IndustryMentorshipDashboard';
import { IndustryAnalyticsView } from './components/industry/IndustryAnalyticsView';
import { InstitutionFacultyCollaborationsView } from './components/institution/InstitutionFacultyCollaborationsView';
import { LoginPage } from './components/auth/LoginPage';
import { RegisterPage } from './components/auth/RegisterPage';
import { ForgotPasswordPage } from './components/auth/ForgotPasswordPage';
import { AuthModal } from './components/common/AuthModal';
import { ApplicationService } from './services/applicationService';
import { AssessmentService } from './services/assessmentService';
import { OpportunityService } from './services/opportunityService';
import { RecruitmentService } from './services/recruitmentService';
import { StudentService } from './services/studentService';
import { FirestoreDataService } from './lib/firestoreService';
import { Application, ApplicationStatus } from './types/application';
import { Opportunity, OpportunityStatus } from './types/opportunity';
import { Student, UserRole } from './types/user';
import { MessagingView } from './components/common/MessagingView';
import { DiscoverView } from './components/search/DiscoverView';
import { UnauthorizedView } from './components/common/UnauthorizedView';
import { useFirebaseAuth } from './context/AuthContext';

export default function App() {
  const { currentUser, customRole, loading: authLoading, logout } = useFirebaseAuth();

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

      if (path === '/login' || path === '/forgot-password') {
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
      } else if (path.includes('/institution/collaborations')) {
        setActiveTab('institution-collaborations');
      } else if (path.includes('/institution/dashboard') || path.includes('/institution')) {
        setActiveTab('inst-overview');
      } else if (path.includes('/discover')) {
        setActiveTab('discover');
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
    
    if (customRole === 'STUDENT' && (path.startsWith('/industry') || path.startsWith('/institution'))) {
      isBlocked = true;
    } else if (customRole === 'INDUSTRY' && (path.startsWith('/student') || path.startsWith('/institution'))) {
      isBlocked = true;
    } else if (customRole === 'INSTITUTION' && (path.startsWith('/student') || path.startsWith('/industry'))) {
      isBlocked = true;
    }
    
    setAccessRestricted(isBlocked);
  }, [currentRoutePath, currentUser, customRole]);

  // Subscribe to real-time updates if connected to Firestore
  useEffect(() => {
    const unsubApps = FirestoreDataService.subscribeToApplications(currentUser?.uid, customRole || undefined, (remoteApps) => {
      if (remoteApps && remoteApps.length > 0) {
        setApplications(remoteApps);
      }
    });

    const unsubOpps =
      customRole === 'STUDENT'
        ? FirestoreDataService.subscribeToPublishedOpportunities((remoteOpps) => {
            if (remoteOpps && remoteOpps.length > 0) {
              setOpportunities(remoteOpps);
            }
          })
        : FirestoreDataService.subscribeToOpportunities(currentUser?.uid, customRole || undefined, (remoteOpps) => {
            if (remoteOpps && remoteOpps.length > 0) {
              setOpportunities(remoteOpps);
            }
          });

    return () => {
      if (unsubApps) unsubApps();
      if (unsubOpps) unsubOpps();
    };
  }, [customRole || 'STUDENT']);

  const handleProfileUpdated = (updatedStudent: Student) => {
    setStudent(updatedStudent);
    setAllStudents(StudentService.getAllStudents());
  };

  const handleApplicationSubmitted = () => {
    setApplications(ApplicationService.getApplications());
    setOpportunities(OpportunityService.getOpportunities());
  };

  const handleCreateOpportunity = (
    oppData: Omit<Opportunity, 'id' | 'createdAt' | 'updatedAt' | 'appliedCount'>
  ) => {
    OpportunityService.createOpportunity(oppData);
    setOpportunities(OpportunityService.getOpportunities());
  };

  const handleToggleOpportunityStatus = (id: string, status: OpportunityStatus) => {
    OpportunityService.toggleStatus(id, status);
    setOpportunities(OpportunityService.getOpportunities());
  };

  const handleApplicationStatusChange = async (
    appId: string,
    status: ApplicationStatus,
    notes?: string
  ) => {
    try {
      await RecruitmentService.updateApplicationStatus(appId, status, undefined, notes);
    } catch {
      ApplicationService.updateStatus(appId, status, notes, customRole || 'STUDENT');
    }
    setApplications(ApplicationService.getApplications());
  };

  if (authLoading) {
    return (
      <div className="min-h-screen bg-slate-900 flex flex-col items-center justify-center p-4 text-white">
        <div className="w-12 h-12 rounded-2xl bg-indigo-600/20 border border-indigo-500/30 flex items-center justify-center mb-4 text-indigo-400">
          <Loader2 className="w-6 h-6 animate-spin" />
        </div>
        <p className="text-sm font-semibold text-slate-300">Verifying SkillBridge authentication session...</p>
      </div>
    );
  }

  // Enforce unauthenticated user gate (unless they are on public pages like /forgot-password)
  const isPublicRoute = currentRoutePath === '/forgot-password' || currentRoutePath === '/login' || currentRoutePath === '/register';
  if (!currentUser && !isPublicRoute) {
    window.history.replaceState(null, '', '/login');
    setCurrentRoutePath('/login');
    // Fall through to the /login handler below
  }

  const handleNavigate = (path: string) => {
    window.history.pushState(null, '', path);
    setCurrentRoutePath(path);
    window.dispatchEvent(new Event('popstate'));
  };

  if (currentRoutePath === '/login' || (!currentUser && !isPublicRoute)) {
    return (
      <LoginPage 
        onNavigate={handleNavigate}
      />
    );
  }

  // Intercept ROLE_CONFLICT
  if (currentUser && customRole === 'ROLE_CONFLICT' as any) {
    return (
      <div className="min-h-screen bg-slate-900 flex flex-col items-center justify-center p-4 text-white">
        <div className="max-w-md w-full bg-slate-800 rounded-2xl p-8 border border-rose-500/30 text-center">
          <div className="w-16 h-16 rounded-full bg-rose-500/20 mx-auto flex items-center justify-center mb-6">
            <Shield className="w-8 h-8 text-rose-500" />
          </div>
          <h2 className="text-xl font-bold mb-4">Account Configuration Error</h2>
          <p className="text-slate-300 mb-8">
            Your account has conflicting role profiles. To protect system integrity, access has been suspended until the conflict is resolved.
          </p>
          <button onClick={() => { logout?.() }} className="px-4 py-2 bg-slate-700 hover:bg-slate-600 rounded-lg font-medium transition">
            Sign Out
          </button>
        </div>
      </div>
    );
  }

  // Intercept PENDING states globally so they cannot access the main application framework
  if (currentRoutePath === '/account-pending' || (currentUser && (customRole === 'PENDING_INDUSTRY' as any || customRole === 'PENDING_INSTITUTION' as any))) {
    return (
      <div className="min-h-screen bg-slate-900 flex flex-col items-center justify-center p-4 text-white">
        <div className="max-w-md w-full bg-slate-800 rounded-2xl p-8 border border-slate-700 text-center shadow-xl">
          <div className="w-16 h-16 rounded-full bg-amber-500/20 mx-auto flex items-center justify-center mb-6">
            <ShieldCheck className="w-8 h-8 text-amber-500" />
          </div>
          <h2 className="text-xl font-bold mb-4">Account Pending Approval</h2>
          <p className="text-slate-300 mb-8">
            Your account is currently under review by our administration team. You will receive an email once your account has been verified and activated.
          </p>
          <button onClick={() => { logout?.() }} className="px-4 py-2 bg-slate-700 hover:bg-slate-600 rounded-lg font-medium transition">
            Sign Out
          </button>
        </div>
      </div>
    );
  }

  // Intercept missing roles globally (except for public routes)
  if (currentUser && !['STUDENT', 'INDUSTRY', 'INSTITUTION'].includes(customRole || '') && !isPublicRoute) {
    return (
      <div className="min-h-screen bg-slate-900 flex flex-col items-center justify-center p-4 text-white">
        <div className="max-w-md w-full bg-slate-800 rounded-2xl p-8 border border-slate-700 text-center">
          <p className="text-slate-300 mb-8">Account configuration is incomplete or role is missing.</p>
          <button onClick={() => { logout?.() }} className="px-4 py-2 bg-slate-700 hover:bg-slate-600 rounded-lg font-medium transition">Sign Out</button>
        </div>
      </div>
    );
  }

  if (currentRoutePath === '/register') {
    return (
      <RegisterPage 
        onNavigate={handleNavigate}
      />
    );
  }



  if (currentRoutePath === '/forgot-password') {
    return (
      <ForgotPasswordPage
        onNavigateLogin={() => {
          window.history.pushState(null, '', '/login');
          setCurrentRoutePath('/login');
          window.dispatchEvent(new Event('popstate'));
        }}
      />
    );
  }

  if (publicPassportStudentId) {
    return (
      <PublicPassportView
        studentId={publicPassportStudentId}
        onBackToApp={() => {
          window.history.pushState(null, '', '/');
          setPublicPassportStudentId(null);
          setActiveTab('dashboard');
        }}
      />
    );
  }

  return (
    <div className="min-h-screen bg-slate-100/70 text-slate-900 flex flex-col font-sans">
      {/* Top Header & Role Switcher Navigation */}
      <Header
        activeRole={customRole || 'STUDENT'}
        activeTab={activeTab}
        onTabChange={(tab) => {
          setActiveTab(tab);
          if (customRole === 'STUDENT') {
            if (tab === 'intelligence') {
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
            } else if (tab === 'learning') {
              setSelectedLearningResourceId(undefined);
              window.history.replaceState(null, '', '/student/learning');
            } else if (tab === 'profile') {
              window.history.replaceState(null, '', '/student/profile');
            } else if (tab === 'passport') {
              window.history.replaceState(null, '', '/student/passport');
            } else if (tab === 'student-mentors') {
              window.history.replaceState(null, '', '/student/mentors');
            } else if (tab === 'student-mentorship') {
              window.history.replaceState(null, '', '/student/mentorship');
            } else if (tab === 'discover') {
              window.history.replaceState(null, '', '/discover');
            }
          } else if (customRole === 'INDUSTRY') {
            if (tab === 'industry-mentorship') {
              window.history.replaceState(null, '', '/industry/mentorship');
            } else if (tab === 'industry-dashboard') {
              window.history.replaceState(null, '', '/industry/recruitment');
            } else if (tab === 'industry-pipeline') {
              window.history.replaceState(null, '', '/industry/pipeline');
            } else if (tab === 'industry-matrix') {
              window.history.replaceState(null, '', '/industry/matrix');
            } else if (tab === 'discover') {
              window.history.replaceState(null, '', '/discover');
            }
          } else if (customRole === 'INSTITUTION') {
            if (tab === 'institution-collaborations') {
              window.history.replaceState(null, '', '/institution/collaborations');
            } else if (tab === 'discover') {
              window.history.replaceState(null, '', '/discover');
            } else {
              window.history.replaceState(null, '', '/institution/dashboard');
            }
          }
        }}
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
      />

      {/* Main Role-Specific Content Area */}
      <main className="flex-1 w-full mx-auto px-4 sm:px-6 lg:px-8 xl:px-10 py-6 sm:py-8">
        <ErrorBoundary fallbackTitle="Module View Error" fallbackMessage="An issue occurred loading this module view. You can reload the section safely.">
        {accessRestricted ? (
          <UnauthorizedView userRole={customRole} />
        ) : (
          <>

        {/* STUDENT VIEWS */}
        {customRole === 'STUDENT' && (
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
                onApplicationSubmitted={handleApplicationSubmitted}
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
                onApplicationWithdrawn={handleApplicationSubmitted}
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
        {customRole === 'INDUSTRY' && (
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
              <IndustryMentorshipDashboard currentIndustryId="ind-cloudscale" />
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
              <IndustryAnalyticsView industryId="ind-cloudscale" />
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

        {/* INSTITUTION VIEWS (PHASE 7 INSTITUTION DASHBOARD & SKILL INTELLIGENCE & PHASE 10 FACULTY COLLABORATION) */}
        {customRole === 'INSTITUTION' && (
          <>
            {activeTab === 'institution-collaborations' ? (
              <InstitutionFacultyCollaborationsView />
            ) : (
              <InstitutionDashboard
                onInspectStudent={(st) => handleOpenPassport(st)}
                initialSection={activeTab === 'inst-gaps' ? 'gaps' : 'overview'}
              />
            )}
          </>
        )}
        {activeTab === 'messages' && (
          <MessagingView activeRole={customRole || 'STUDENT'} />
        )}
        {activeTab === 'discover' && (
          <DiscoverView activeRole={customRole || 'STUDENT'} />
        )}
        
          </>
        )}
        </ErrorBoundary>
      </main>

      {/* Digital Skill Passport Modal (Cryptographic Verified Credential) */}
      <SkillPassportModal
        isOpen={isPassportOpen}
        onClose={() => setIsPassportOpen(false)}
        student={passportStudent}
      />

      {/* Subdued Footer */}
      <footer className="border-t border-slate-200 bg-white py-4 text-center text-xs text-slate-500">
        <p>
          SkillBridge · From Skills to Opportunities
        </p>
      </footer>
    </div>
  );
}
