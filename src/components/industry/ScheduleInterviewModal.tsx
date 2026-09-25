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
          location: mode === 'OFFLINE' ? location : undefined,
          meetingUrl: mode === 'ONLINE' ? meetingUrl : undefined,
          notes: notes.trim() || undefined,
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
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-slate-200">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <div className="flex items-center space-x-2.5">
            <div className="w-9 h-9 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center font-bold">
              <Calendar className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-slate-900 text-sm">Schedule Candidate Interview</h3>
              <p className="text-xs text-slate-500">
                {application.studentName} · {application.opportunityTitle}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {error && (
          <div className="mt-3 p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-700 text-xs flex items-center space-x-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-4 space-y-4 text-xs">
          {/* Interview Mode */}
          <div>
            <label className="font-semibold text-slate-700 block mb-1">Interview Format / Mode</label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setMode('ONLINE')}
                className={`p-2.5 rounded-xl border font-semibold flex flex-col items-center gap-1 transition ${
                  mode === 'ONLINE'
                    ? 'border-purple-600 bg-purple-50 text-purple-700'
                    : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
              >
                <Video className="w-4 h-4" />
                <span>Online (Video Call)</span>
              </button>
              <button
                type="button"
                onClick={() => setMode('OFFLINE')}
                className={`p-2.5 rounded-xl border font-semibold flex flex-col items-center gap-1 transition ${
                  mode === 'OFFLINE'
                    ? 'border-purple-600 bg-purple-50 text-purple-700'
                    : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
              >
                <MapPin className="w-4 h-4" />
                <span>Offline (In Person)</span>
              </button>
            </div>
          </div>

          {/* Date & Time */}
          <div>
            <label className="font-semibold text-slate-700 block mb-1">Date & Time</label>
            <input
              type="datetime-local"
              required
              value={scheduledDate}
              onChange={(e) => setScheduledDate(e.target.value)}
              className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-purple-500"
            />
          </div>

          {/* Location or Meeting URL */}
          {mode === 'ONLINE' ? (
            <div>
              <label className="font-semibold text-slate-700 block mb-1">Meeting Link / Virtual Room</label>
              <input
                type="url"
                value={meetingUrl}
                onChange={(e) => setMeetingUrl(e.target.value)}
                placeholder="https://meet.google.com/..."
                className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-purple-500"
              />
            </div>
          ) : mode === 'OFFLINE' ? (
            <div>
              <label className="font-semibold text-slate-700 block mb-1">Office / Room Location</label>
              <input
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="HQ Conference Room 3B, Tech Park, Bangalore"
                className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-purple-500"
              />
            </div>
          ) : null}

          {/* Internal Notes */}
          <div>
            <label className="font-semibold text-slate-700 block mb-1">
              Recruiter Internal Notes (Private)
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Focus on data structures, system design, and verified project credentials..."
              className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-purple-500"
            />
          </div>

          <div className="pt-3 border-t border-slate-100 flex items-center justify-end space-x-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg font-semibold text-slate-600 hover:bg-slate-100 transition"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-4 py-2 rounded-lg font-semibold text-white bg-purple-600 hover:bg-purple-700 disabled:opacity-50 shadow-sm transition"
            >
              {isSubmitting ? 'Scheduling...' : 'Confirm & Schedule Interview'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
