import React, { useState } from 'react';
import { Calendar, Clock, MapPin, Video, UserCheck, X, AlertCircle } from 'lucide-react';
import { InterviewMode } from '../../types/placement';
import { Application } from '../../types/application';
import { InterviewService } from '../../services/interviewService';

interface ScheduleInterviewModalProps {
 application: Application;
 onClose: () => void;
 onScheduled: () => void;
}

export const ScheduleInterviewModal: React.FC<ScheduleInterviewModalProps> = ({
 application,
 onClose,
 onScheduled,
}) => {
 const [mode, setMode] = useState<InterviewMode>('ONLINE');
 const [scheduledDate, setScheduledDate] = useState(
 new Date(Date.now() + 2 * 86400000).toISOString().slice(0, 16)
 );
 const [location, setLocation] = useState('');
 const [meetingUrl, setMeetingUrl] = useState('https://meet.google.com/sb-interview-room');
 const [notes, setNotes] = useState('');
 const [error, setError] = useState<string | null>(null);
 const [isSubmitting, setIsSubmitting] = useState(false);
 const [idempotencyKey] = useState(
   () => `int_${application.id}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`
 );
 const localTimezone =
   typeof Intl !== 'undefined' ? Intl.DateTimeFormat().resolvedOptions().timeZone : 'UTC';

 const handleSubmit = async (e: React.FormEvent) => {
 e.preventDefault();
 setError(null);
 setIsSubmitting(true);

 try {
     await InterviewService.createInterview(
       {
         applicationId: application.id,
         mode,
         scheduledAt: new Date(scheduledDate).toISOString(),
         timezone: localTimezone,
         location: mode === 'OFFLINE' ? location : undefined,
         meetingUrl: mode === 'ONLINE' ? meetingUrl : undefined,
         notes: notes.trim() || undefined,
         idempotencyKey,
       },
       'INDUSTRY'
     );
 onScheduled();
 onClose();
 } catch (err: any) {
 setError(err.message || 'Failed to schedule interview.');
 } finally {
 setIsSubmitting(false);
 }
 };

 return (
 <div className="fixed inset-0 z-50 bg-[#0F2347]/45 flex items-center justify-center p-4">
 <div
 role="dialog"
 aria-modal="true"
 aria-label="Schedule Candidate Interview"
 className="bg-white rounded-lg max-w-lg w-full p-6 shadow-md border border-[#DBE8F7]"
 >
 <div className="flex items-center justify-between pb-3 border-b border-[#DBE8F7]">
 <div className="flex items-center space-x-2.5">
 <div className="w-9 h-9 rounded-lg bg-[#EFF6FF] text-[#1457D9] border border-[#DBE8F7] flex items-center justify-center font-bold">
 <Calendar className="w-5 h-5" />
 </div>
 <div>
 <h3 className="font-bold text-[#15243D] text-sm">Schedule Candidate Interview</h3>
 <p className="text-xs text-[#52627A]">
 {application.studentName} &middot; {application.opportunityTitle}
 </p>
 </div>
 </div>
 <button
 onClick={onClose}
 aria-label="Close schedule modal"
 className="p-1.5 text-[#52627A] hover:text-[#15243D] rounded-lg hover:bg-[#F1F6FC] transition-colors cursor-pointer"
 >
 <X className="w-5 h-5" />
 </button>
 </div>

 {error && (
 <div className="mt-3 p-3 bg-rose-50 border border-rose-200 rounded-lg text-rose-700 text-xs flex items-center space-x-2">
 <AlertCircle className="w-4 h-4 shrink-0" />
 <span>{error}</span>
 </div>
 )}

 <form onSubmit={handleSubmit} className="mt-4 space-y-4 text-xs">
 {/* Interview Mode */}
 <div>
 <label className="font-semibold text-[#15243D] block mb-1">Interview Format / Mode</label>
 <div className="grid grid-cols-2 gap-2">
 <button
 type="button"
 onClick={() => setMode('ONLINE')}
 className={`p-2.5 rounded-lg border font-semibold flex flex-col items-center gap-1 transition-colors cursor-pointer ${
 mode === 'ONLINE'
 ? 'border-[#1457D9] bg-[#EFF6FF] text-[#1457D9]'
 : 'border-[#DBE8F7] text-[#52627A] hover:bg-[#F8FBFE]'
 }`}
 >
 <Video className="w-4 h-4" />
 <span>Online (Video Call)</span>
 </button>
 <button
 type="button"
 onClick={() => setMode('OFFLINE')}
 className={`p-2.5 rounded-lg border font-semibold flex flex-col items-center gap-1 transition-colors cursor-pointer ${
 mode === 'OFFLINE'
 ? 'border-[#1457D9] bg-[#EFF6FF] text-[#1457D9]'
 : 'border-[#DBE8F7] text-[#52627A] hover:bg-[#F8FBFE]'
 }`}
 >
 <MapPin className="w-4 h-4" />
 <span>Offline (In Person)</span>
 </button>
 </div>
 </div>

 {/* Date & Time */}
 <div>
 <label className="font-semibold text-[#15243D] block mb-1">Date &amp; Time</label>
 <input
 type="datetime-local"
 required
 value={scheduledDate}
 onChange={(e) => setScheduledDate(e.target.value)}
 className="w-full p-2.5 bg-white border border-[#DBE8F7] rounded-lg text-[#15243D] focus:outline-none focus:ring-2 focus:ring-[#1457D9]/20 focus:border-[#1457D9]"
 />
 </div>

 {/* Location or Meeting URL */}
 {mode === 'ONLINE' ? (
 <div>
 <label className="font-semibold text-[#15243D] block mb-1">Meeting Link / Virtual Room</label>
 <input
 type="url"
 value={meetingUrl}
 onChange={(e) => setMeetingUrl(e.target.value)}
 placeholder="https://meet.google.com/..."
 className="w-full p-2.5 bg-white border border-[#DBE8F7] rounded-lg text-[#15243D] focus:outline-none focus:ring-2 focus:ring-[#1457D9]/20 focus:border-[#1457D9]"
 />
 </div>
 ) : mode === 'OFFLINE' ? (
 <div>
 <label className="font-semibold text-[#15243D] block mb-1">Office / Room Location</label>
 <input
 type="text"
 value={location}
 onChange={(e) => setLocation(e.target.value)}
 placeholder="Office location and room details"
 className="w-full p-2.5 bg-white border border-[#DBE8F7] rounded-lg text-[#15243D] focus:outline-none focus:ring-2 focus:ring-[#1457D9]/20 focus:border-[#1457D9]"
 />
 </div>
 ) : null}

 {/* Internal Notes */}
 <div>
 <label className="font-semibold text-[#15243D] block mb-1">
 Recruiter Internal Notes (Private)
 </label>
 <textarea
 rows={2}
 value={notes}
 onChange={(e) => setNotes(e.target.value)}
 placeholder="Interview focus areas and candidate evaluation notes..."
 className="w-full p-2.5 bg-white border border-[#DBE8F7] rounded-lg text-[#15243D] focus:outline-none focus:ring-2 focus:ring-[#1457D9]/20 focus:border-[#1457D9]"
 />
 </div>

 <div className="pt-3 border-t border-[#DBE8F7] flex items-center justify-end space-x-2">
 <button
 type="button"
 onClick={onClose}
 className="px-4 py-2 rounded-lg font-semibold text-[#52627A] hover:bg-[#F1F6FC] transition-colors cursor-pointer"
 >
 Cancel
 </button>
 <button
 type="submit"
 disabled={isSubmitting}
 className="px-4 py-2 rounded-lg font-semibold text-white bg-[#1457D9] hover:bg-[#1048B8] disabled:opacity-50 shadow-xs transition-colors cursor-pointer"
 >
 {isSubmitting ? 'Scheduling...' : 'Confirm & Schedule Interview'}
 </button>
 </div>
 </form>
 </div>
 </div>
 );
};
