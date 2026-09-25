import React, { useState, useEffect } from 'react';
import {
  Briefcase,
  Building2,
  CheckCircle2,
  Compass,
  GraduationCap,
  LogIn,
  LogOut,
  Shield,
  ShieldCheck,
  Sparkles,
  User,
  MessageSquare,
  Menu,
  X,
} from 'lucide-react';
import { useFirebaseAuth } from '../../context/AuthContext';
import { UserRole } from '../../types/user';
import { AuthModal } from './AuthModal';
import { NotificationCenter } from './NotificationCenter';

interface HeaderProps {
  activeRole: UserRole;
  activeTab: string;
  onTabChange: (tab: string) => void;
  onOpenPassport?: () => void;
  onNavigate?: (actionUrl?: string) => void;
}

export const Header: React.FC<HeaderProps> = ({
  activeRole,
  activeTab,
  onTabChange,
  onOpenPassport,
  onNavigate,
}) => {
  const { currentUser, isConfigured, logout } = useFirebaseAuth();
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsMobileMenuOpen(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);


  const handleMobileTabChange = (tab: string) => {
    onTabChange(tab);
    setIsMobileMenuOpen(false);
  };


  return (
    <header className="bg-slate-900 border-b border-slate-800 text-white sticky top-0 z-40">
      <div className="w-full mx-auto px-4 sm:px-6 lg:px-8 xl:px-10">
        <div className="flex items-center justify-between h-16">
          {/* Hamburger Menu Toggle */}
          <button
            onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
            className="p-2 mr-3 text-slate-300 hover:text-white rounded-lg hover:bg-slate-800 transition"
            aria-label={isMobileMenuOpen ? "Close navigation menu" : "Open navigation menu"}
          >
            <Menu className="w-6 h-6" />
          </button>

          {/* Brand & Tagline */}
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-indigo-500 to-blue-600 flex items-center justify-center shadow-md shadow-indigo-500/20">
              <Sparkles className="w-5 h-5 text-white" />
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <span className="font-bold text-lg tracking-tight text-white">
                  SkillBridge
                </span>
              </div>
              <p className="text-xs text-slate-400 font-medium hidden sm:block">
                From Skills to Opportunities
              </p>
            </div>
          </div>

          {/* Messaging Tab - Hidden on Mobile */}
          <button
            id="header-messaging-tab"
            onClick={() => onTabChange('messages')}
            className={`hidden lg:flex items-center space-x-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              activeTab === 'messages'
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'text-slate-300 hover:text-white hover:bg-slate-700/50'
            }`}
          >
            <MessageSquare className="w-3.5 h-3.5" />
            <span>Messages</span>
          </button>
          {/* Discover Tab - Hidden on Mobile */}
          <button
            id="header-discover-tab"
            onClick={() => onTabChange('discover')}
            className={`hidden lg:flex items-center space-x-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              activeTab === 'discover'
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'text-slate-300 hover:text-white hover:bg-slate-700/50'
            }`}
          >
            <Compass className="w-3.5 h-3.5" />
            <span>Discover</span>
          </button>
          {/* Right Header Controls */}
          <div className="flex items-center space-x-3">
            {activeRole === 'STUDENT' && onOpenPassport && (
              <button
                id="header-open-passport-btn"
                onClick={onOpenPassport}
                className="hidden md:flex items-center space-x-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-emerald-500/10 text-emerald-300 border border-emerald-500/30 hover:bg-emerald-500/20 transition"
              >
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                <span>Skill Passport</span>
              </button>
            )}

            {/* In-App Notifications Center */}
            <NotificationCenter
              activeRole={activeRole}
              currentUserId={currentUser?.uid}
              onNavigate={onNavigate}
            />

            <div className="flex items-center space-x-2 pl-2 border-l border-slate-800 text-xs text-slate-300">
              {/* Firebase status badge */}
              <div
                title="Connected to Firebase project: skillbridge-ff3f4"
                className="hidden sm:flex items-center space-x-1 px-2 py-0.5 rounded-full bg-slate-800 border border-slate-700 text-[10px] text-amber-400"
              >
                <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse"></span>
                <span>skillbridge-ff3f4</span>
              </div>

              {currentUser ? (
                <div className="flex items-center space-x-2">
                  <div className="w-8 h-8 rounded-full bg-indigo-600 flex items-center justify-center text-white font-semibold border border-indigo-500 overflow-hidden">
                    {currentUser.photoURL ? (
                      <img
                        src={currentUser.photoURL}
                        alt={currentUser.displayName || 'User'}
                        className="w-full h-full object-cover"
                        referrerPolicy="no-referrer"
                      />
                    ) : (
                      currentUser.displayName?.[0] || 'U'
                    )}
                  </div>
                  <div className="hidden lg:block text-left">
                    <p className="font-semibold text-white leading-tight">
                      {currentUser.displayName || currentUser.email?.split('@')[0] || 'Authenticated User'}
                    </p>
                    <p className="text-[10px] text-emerald-400 flex items-center gap-1">
                      <CheckCircle2 className="w-2.5 h-2.5" /> Firebase Auth
                    </p>
                  </div>
                  <button
                    onClick={logout}
                    title="Sign Out"
                    className="p-1 text-slate-400 hover:text-rose-400 rounded transition"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                  </button>
                </div>
              ) : (
                <div className="flex items-center space-x-2">
                  <div className="w-8 h-8 rounded-full bg-slate-700 flex items-center justify-center text-slate-200 font-semibold border border-slate-600">
                    {activeRole === 'STUDENT' ? 'ST' : activeRole === 'INDUSTRY' ? 'IN' : 'AD'}
                  </div>
                  <div className="hidden lg:block text-left">
                    <p className="font-semibold text-white leading-tight">
                      {activeRole === 'STUDENT'
                        ? 'Student Profile'
                        : activeRole === 'INDUSTRY'
                        ? 'Industry Profile'
                        : 'Institution Admin'}
                    </p>
                    <p className="text-[11px] text-slate-400">
                      {activeRole === 'STUDENT'
                        ? 'B.Tech CSE · NITK'
                        : activeRole === 'INDUSTRY'
                        ? 'Enterprise Hiring Partner'
                        : 'Institutional Admin'}
                    </p>
                  </div>
                  {isConfigured && (
                    <button
                      onClick={() => {
                        window.history.pushState(null, '', '/login');
                        window.dispatchEvent(new Event('popstate'));
                      }}
                      className="hidden sm:flex items-center space-x-1 px-2.5 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-[11px] font-semibold transition shadow-sm"
                    >
                      <LogIn className="w-3 h-3" />
                      <span>Sign In</span>
                    </button>
                  )}
                </div>
              )}

            </div>
          </div>
        </div>

      </div>


      {/* Navigation Drawer Overlay */}
      {isMobileMenuOpen && (
        <div 
          className="fixed inset-0 bg-black/60 z-40 backdrop-blur-sm transition-opacity" 
          onClick={() => setIsMobileMenuOpen(false)} 
        />
      )}
      
      {/* Navigation Drawer */}
      <div 
        className={`fixed inset-y-0 left-0 w-72 bg-slate-900 border-r border-slate-800 shadow-2xl z-50 transform transition-transform duration-300 ease-in-out ${
          isMobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
        } overflow-y-auto`}
      >
        <div className="flex items-center justify-between px-4 py-5 border-b border-slate-800">
          <div className="flex items-center space-x-3">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-indigo-500 to-blue-600 flex items-center justify-center shadow-md">
              <Sparkles className="w-4 h-4 text-white" />
            </div>
            <span className="font-bold text-lg text-white">SkillBridge</span>
          </div>
          <button onClick={() => setIsMobileMenuOpen(false)} className="p-2 text-slate-400 hover:text-white rounded-lg transition" aria-label="Close navigation menu">
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="px-4 py-6 space-y-6">
            {/* Mobile Global Actions */}
            <div>
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-3">Global</p>
              <div className="flex flex-col space-y-2">
                <button
                  onClick={() => { onTabChange('messages'); setIsMobileMenuOpen(false); }}
                  className={`flex items-center space-x-2 px-3 py-2.5 rounded-xl text-sm font-semibold transition-colors ${
                    activeTab === 'messages'
                      ? 'bg-indigo-600 text-white shadow-sm'
                      : 'text-slate-300 hover:text-white hover:bg-slate-800'
                  }`}
                >
                  <MessageSquare className="w-4 h-4" />
                  <span>Messages</span>
                </button>
                {activeRole === 'STUDENT' && onOpenPassport && (
                  <button
                    onClick={() => { setIsMobileMenuOpen(false); onOpenPassport(); }}
                    className="flex items-center space-x-2 px-3 py-2.5 rounded-xl text-sm font-medium bg-emerald-500/10 text-emerald-300 border border-emerald-500/30 hover:bg-emerald-500/20 transition"
                  >
                    <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                    <span>Skill Passport</span>
                  </button>
                )}
                <button
                  onClick={() => { onTabChange('discover'); setIsMobileMenuOpen(false); }}
                  className={`flex items-center space-x-2 px-3 py-2.5 rounded-xl text-sm font-semibold transition-colors ${
                    activeTab === 'discover'
                      ? 'bg-indigo-600 text-white shadow-sm'
                      : 'text-slate-300 hover:text-white hover:bg-slate-800'
                  }`}
                >
                  <Compass className="w-4 h-4" />
                  <span>Discover</span>
                </button>
              </div>
            </div>

            {/* Mobile Navigation Tabs */}
            <div className="pt-2">
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-3">Navigation</p>
              <div className="flex flex-col space-y-1">
                {activeRole === 'STUDENT' && (
                  <>
                    <button onClick={() => { onTabChange('dashboard'); setIsMobileMenuOpen(false); }} className={`text-left px-3 py-2 rounded-lg text-sm transition-colors ${activeTab === 'dashboard' ? 'bg-indigo-500/10 text-indigo-400 font-semibold' : 'text-slate-300 hover:bg-slate-800'}`}>Dashboard</button>
                    <button onClick={() => { onTabChange('student-career'); setIsMobileMenuOpen(false); }} className={`text-left px-3 py-2 rounded-lg text-sm transition-colors ${activeTab === 'student-career' ? 'bg-indigo-500/10 text-indigo-400 font-semibold' : 'text-slate-300 hover:bg-slate-800'}`}>Career Guidance</button>
                    <button onClick={() => { onTabChange('profile'); setIsMobileMenuOpen(false); }} className={`text-left px-3 py-2 rounded-lg text-sm transition-colors ${activeTab === 'profile' ? 'bg-indigo-500/10 text-indigo-400 font-semibold' : 'text-slate-300 hover:bg-slate-800'}`}>My Profile</button>
                    <button onClick={() => { onTabChange('intelligence'); setIsMobileMenuOpen(false); }} className={`text-left px-3 py-2 rounded-lg text-sm transition-colors ${activeTab === 'intelligence' ? 'bg-indigo-500/10 text-indigo-400 font-semibold' : 'text-slate-300 hover:bg-slate-800'}`}>Skill Intelligence & Gaps</button>
                    <button onClick={() => { onTabChange('assessments'); setIsMobileMenuOpen(false); }} className={`text-left px-3 py-2 rounded-lg text-sm transition-colors ${activeTab === 'assessments' ? 'bg-indigo-500/10 text-indigo-400 font-semibold' : 'text-slate-300 hover:bg-slate-800'}`}>Skill Assessments</button>
                    <button onClick={() => { onTabChange('opportunities'); setIsMobileMenuOpen(false); }} className={`text-left px-3 py-2 rounded-lg text-sm transition-colors ${activeTab === 'opportunities' ? 'bg-indigo-500/10 text-indigo-400 font-semibold' : 'text-slate-300 hover:bg-slate-800'}`}>Opportunities & Matches</button>
                    <button onClick={() => { onTabChange('applications'); setIsMobileMenuOpen(false); }} className={`text-left px-3 py-2 rounded-lg text-sm transition-colors ${activeTab === 'applications' ? 'bg-indigo-500/10 text-indigo-400 font-semibold' : 'text-slate-300 hover:bg-slate-800'}`}>Applications</button>
                    <button onClick={() => { onTabChange('student-placements'); setIsMobileMenuOpen(false); }} className={`text-left px-3 py-2 rounded-lg text-sm transition-colors ${activeTab === 'student-placements' ? 'bg-indigo-500/10 text-indigo-400 font-semibold' : 'text-slate-300 hover:bg-slate-800'}`}>Offers & Interviews</button>
                    <button onClick={() => { onTabChange('learning'); setIsMobileMenuOpen(false); }} className={`text-left px-3 py-2 rounded-lg text-sm transition-colors ${activeTab === 'learning' ? 'bg-indigo-500/10 text-indigo-400 font-semibold' : 'text-slate-300 hover:bg-slate-800'}`}>Learning & Courses</button>
                    <button onClick={() => { onTabChange('certifications'); setIsMobileMenuOpen(false); }} className={`text-left px-3 py-2 rounded-lg text-sm transition-colors ${activeTab === 'certifications' ? 'bg-indigo-500/10 text-indigo-400 font-semibold' : 'text-slate-300 hover:bg-slate-800'}`}>Certifications</button>
                    <button onClick={() => { onTabChange('student-analytics'); setIsMobileMenuOpen(false); }} className={`text-left px-3 py-2 rounded-lg text-sm transition-colors ${activeTab === 'student-analytics' ? 'bg-indigo-500/10 text-indigo-400 font-semibold' : 'text-slate-300 hover:bg-slate-800'}`}>My Analytics & Reports</button>
                    <button onClick={() => { onTabChange('student-mentors'); setIsMobileMenuOpen(false); }} className={`text-left px-3 py-2 rounded-lg text-sm transition-colors ${activeTab === 'student-mentors' ? 'bg-indigo-500/10 text-indigo-400 font-semibold' : 'text-slate-300 hover:bg-slate-800'}`}>Discover Mentors</button>
                    <button onClick={() => { onTabChange('student-mentorship'); setIsMobileMenuOpen(false); }} className={`text-left px-3 py-2 rounded-lg text-sm transition-colors ${activeTab === 'student-mentorship' ? 'bg-indigo-500/10 text-indigo-400 font-semibold' : 'text-slate-300 hover:bg-slate-800'}`}>My Mentorship</button>
                  </>
                )}
                {activeRole === 'INDUSTRY' && (
                  <>
                    <button onClick={() => { onTabChange('industry-dashboard'); setIsMobileMenuOpen(false); }} className={`text-left px-3 py-2 rounded-lg text-sm transition-colors ${activeTab === 'industry-dashboard' ? 'bg-indigo-500/10 text-indigo-400 font-semibold' : 'text-slate-300 hover:bg-slate-800'}`}>Recruitment Dashboard</button>
                    <button onClick={() => { onTabChange('industry-mentorship'); setIsMobileMenuOpen(false); }} className={`text-left px-3 py-2 rounded-lg text-sm transition-colors ${activeTab === 'industry-mentorship' ? 'bg-indigo-500/10 text-indigo-400 font-semibold' : 'text-slate-300 hover:bg-slate-800'}`}>Mentorship Hub</button>
                    <button onClick={() => { onTabChange('industry-pipeline'); setIsMobileMenuOpen(false); }} className={`text-left px-3 py-2 rounded-lg text-sm transition-colors ${activeTab === 'industry-pipeline' ? 'bg-indigo-500/10 text-indigo-400 font-semibold' : 'text-slate-300 hover:bg-slate-800'}`}>Candidate Match & Pipeline</button>
                    <button onClick={() => { onTabChange('industry-matrix'); setIsMobileMenuOpen(false); }} className={`text-left px-3 py-2 rounded-lg text-sm transition-colors ${activeTab === 'industry-matrix' ? 'bg-indigo-500/10 text-indigo-400 font-semibold' : 'text-slate-300 hover:bg-slate-800'}`}>Candidate Comparison Matrix</button>
                    <button onClick={() => { onTabChange('industry-analytics'); setIsMobileMenuOpen(false); }} className={`text-left px-3 py-2 rounded-lg text-sm transition-colors ${activeTab === 'industry-analytics' ? 'bg-indigo-500/10 text-indigo-400 font-semibold' : 'text-slate-300 hover:bg-slate-800'}`}>Analytics & Reports</button>
                    <button onClick={() => { onTabChange('industry-postings'); setIsMobileMenuOpen(false); }} className={`text-left px-3 py-2 rounded-lg text-sm transition-colors ${activeTab === 'industry-postings' ? 'bg-indigo-500/10 text-indigo-400 font-semibold' : 'text-slate-300 hover:bg-slate-800'}`}>Manage Postings</button>
                  </>
                )}
                {activeRole === 'INSTITUTION' && (
                  <>
                    <button onClick={() => { onTabChange('inst-overview'); setIsMobileMenuOpen(false); }} className={`text-left px-3 py-2 rounded-lg text-sm transition-colors ${activeTab === 'inst-overview' ? 'bg-indigo-500/10 text-indigo-400 font-semibold' : 'text-slate-300 hover:bg-slate-800'}`}>Readiness & Placement Overview</button>
                    <button onClick={() => { onTabChange('inst-gaps'); setIsMobileMenuOpen(false); }} className={`text-left px-3 py-2 rounded-lg text-sm transition-colors ${activeTab === 'inst-gaps' ? 'bg-indigo-500/10 text-indigo-400 font-semibold' : 'text-slate-300 hover:bg-slate-800'}`}>Curriculum Skill Gap Analytics</button>
                    <button onClick={() => { onTabChange('institution-collaborations'); setIsMobileMenuOpen(false); }} className={`text-left px-3 py-2 rounded-lg text-sm transition-colors ${activeTab === 'institution-collaborations' ? 'bg-indigo-500/10 text-indigo-400 font-semibold' : 'text-slate-300 hover:bg-slate-800'}`}>Faculty Collaborations</button>
                  </>
                )}
              </div>
            </div>
            
            {/* Mobile Logout */}
            {currentUser && (
              <div className="pt-4 border-t border-slate-800">
                <button
                  onClick={() => { setIsMobileMenuOpen(false); logout(); }}
                  className="flex items-center space-x-2 px-3 py-2.5 w-full text-left rounded-xl text-sm font-semibold text-rose-400 hover:text-rose-300 hover:bg-slate-800 transition"
                >
                  <LogOut className="w-4 h-4" />
                  <span>Sign Out</span>
                </button>
              </div>
            )}

        </div>
      </div>
      
      <AuthModal isOpen={showAuthModal} onClose={() => setShowAuthModal(false)} />
    </header>
  );
};
