import React from 'react';
import { Sparkles, BookOpen, Users, BriefcaseBusiness } from 'lucide-react';

export const AuthBranding: React.FC = () => {
  return (
    <div className="relative overflow-hidden rounded-3xl bg-slate-900 p-8 lg:p-12 text-white shadow-2xl flex flex-col h-full min-h-[600px] border border-slate-800">
      
      {/* Subtle Background Gradient Accent */}
      <div className="absolute inset-0 bg-gradient-to-br from-indigo-950 via-slate-900 to-slate-950 pointer-events-none" />
      <div className="absolute top-[-20%] left-[-10%] w-[50%] h-[50%] bg-indigo-600/10 rounded-full blur-[100px] pointer-events-none" />

      <div className="relative z-10 flex flex-col h-full">
        {/* Top Header & Brand */}
        <div className="flex items-center space-x-3 mb-16">
          <div className="w-10 h-10 rounded-xl bg-indigo-600 flex items-center justify-center shadow-sm">
            <Sparkles className="w-5 h-5 text-white" />
          </div>
          <div className="flex flex-col">
            <span className="font-bold text-xl tracking-tight text-white leading-none">SkillBridge</span>
            <span className="text-[11px] text-indigo-200/80 font-medium tracking-wide mt-1">
              From Skills to Opportunities.
            </span>
          </div>
        </div>

        {/* Hero Title & Value Proposition */}
        <div className="space-y-5 flex-1">
          <h1 className="text-4xl lg:text-5xl font-bold text-white tracking-tight leading-[1.15]">
            Build Skills.<br />
            Create Opportunities.<br />
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-400 via-indigo-400 to-purple-400">
              Shape Your Future.
            </span>
          </h1>
          <p className="text-sm lg:text-base text-slate-300 leading-relaxed max-w-md font-medium">
            SkillBridge connects students, institutions and industry through skills, learning and opportunity — building a stronger, smarter future for everyone.
          </p>

          {/* Highlight Feature List (Three Pillars) */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 pt-6">
            <div className="flex flex-col gap-3">
              <div className="w-10 h-10 rounded-full bg-slate-800 border border-slate-700 flex items-center justify-center text-blue-400 shadow-sm">
                <BookOpen className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-white">Learn</h3>
                <p className="text-xs text-slate-400 mt-1 leading-relaxed">Discover learning resources and close your skill gaps.</p>
              </div>
            </div>

            <div className="flex flex-col gap-3">
              <div className="w-10 h-10 rounded-full bg-slate-800 border border-slate-700 flex items-center justify-center text-indigo-400 shadow-sm">
                <Users className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-white">Connect</h3>
                <p className="text-xs text-slate-400 mt-1 leading-relaxed">Connect with industry and mentors.</p>
              </div>
            </div>

            <div className="flex flex-col gap-3">
              <div className="w-10 h-10 rounded-full bg-slate-800 border border-slate-700 flex items-center justify-center text-purple-400 shadow-sm">
                <BriefcaseBusiness className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-white">Grow</h3>
                <p className="text-xs text-slate-400 mt-1 leading-relaxed">Turn verified skills into real opportunities.</p>
              </div>
            </div>
          </div>
        </div>

        {/* Hero Visual: Ecosystem Diagram */}
        <div className="relative mt-12 pt-8 hidden lg:block">
          {/* Subtle curved bridge line connecting elements */}
          <div className="absolute top-[60px] left-[5%] right-[5%] h-[100px] border-t border-slate-700/60 rounded-[100%] pointer-events-none" />
          
          <div className="relative z-10 flex justify-between items-center px-4">
            
            <div className="flex flex-col items-center gap-2 relative mt-4">
              <div className="w-2.5 h-2.5 rounded-full bg-slate-400 ring-4 ring-slate-800 z-10" />
              <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider absolute top-5 whitespace-nowrap">Students</span>
            </div>

            <div className="flex flex-col items-center gap-2 relative -mt-6">
              <div className="w-2.5 h-2.5 rounded-full bg-blue-400 ring-4 ring-slate-800 z-10" />
              <span className="text-[10px] font-semibold text-blue-300 uppercase tracking-wider absolute top-5 whitespace-nowrap">Skills</span>
            </div>

            <div className="flex flex-col items-center gap-2 relative -mt-10">
              <div className="w-3 h-3 rounded-full bg-indigo-400 ring-4 ring-slate-800 z-10 shadow-[0_0_12px_rgba(129,140,248,0.5)]" />
              <span className="text-[10px] font-bold text-indigo-300 uppercase tracking-wider absolute top-5 whitespace-nowrap">Assessment</span>
            </div>

            <div className="flex flex-col items-center gap-2 relative -mt-6">
              <div className="w-2.5 h-2.5 rounded-full bg-purple-400 ring-4 ring-slate-800 z-10" />
              <span className="text-[10px] font-semibold text-purple-300 uppercase tracking-wider absolute top-5 whitespace-nowrap">Industry</span>
            </div>

            <div className="flex flex-col items-center gap-2 relative mt-4">
              <div className="w-2.5 h-2.5 rounded-full bg-slate-400 ring-4 ring-slate-800 z-10" />
              <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider absolute top-5 whitespace-nowrap">Opportunities</span>
            </div>

          </div>
        </div>
      </div>
    </div>
  );
};
