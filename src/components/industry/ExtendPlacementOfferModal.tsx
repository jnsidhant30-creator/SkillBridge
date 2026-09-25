import React, { useState } from 'react';
import { Award, Briefcase, Calendar, DollarSign, FileText, Sparkles, X, AlertCircle } from 'lucide-react';
import { PlacementType } from '../../types/placement';
import { Application } from '../../types/application';
import { PlacementService } from '../../services/placementService';

interface ExtendPlacementOfferModalProps {
  application: Application;
  onClose: () => void;
  onOfferExtended: () => void;
}

export const ExtendPlacementOfferModal: React.FC<ExtendPlacementOfferModalProps> = ({
  application,
  onClose,
  onOfferExtended,
}) => {
  const defaultPlacementType: PlacementType =
    application.opportunityType === 'JOB'
      ? 'FULL_TIME'
      : 'INTERNSHIP';

  const [placementType, setPlacementType] = useState<PlacementType>(defaultPlacementType);
  const [joiningDate, setJoiningDate] = useState(
    new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10)
  );
  const [packageOrStipend, setPackageOrStipend] = useState('₹18,00,000 / annum');
  const [terms, setTerms] = useState(
    'Standard 6-month probation followed by full-time employment conversion subject to graduation completion.'
  );
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsSubmitting(true);

    try {
      await PlacementService.createPlacementOffer(
        {
          applicationId: application.id,
          placementType,
          offerDate: new Date().toISOString(),
          joiningDate: new Date(joiningDate).toISOString(),
          packageOrStipend: packageOrStipend.trim(),
          terms: terms.trim() || undefined,
        },
        'INDUSTRY'
      );
      onOfferExtended();
      onClose();
    } catch (err: any) {
      setError(err.message || 'Failed to extend placement offer.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-slate-200">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <div className="flex items-center space-x-2.5">
            <div className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center font-bold">
              <Award className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-slate-900 text-sm">Formal Placement Offer</h3>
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
          {/* Placement Type */}
          <div>
            <label className="font-semibold text-slate-700 block mb-1">Placement Category</label>
            <div className="grid grid-cols-3 gap-2">
              {(['FULL_TIME', 'INTERNSHIP', 'PART_TIME'] as PlacementType[]).map((type) => (
                <button
                  key={type}
                  type="button"
                  onClick={() => setPlacementType(type)}
                  className={`p-2 rounded-xl border font-semibold text-center transition ${
                    placementType === type
                      ? 'border-indigo-600 bg-indigo-50 text-indigo-700'
                      : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  {type === 'FULL_TIME' ? 'Full Time' : type === 'INTERNSHIP' ? 'Internship' : 'Part Time'}
                </button>
              ))}
            </div>
          </div>

          {/* Expected Joining Date */}
          <div>
            <label className="font-semibold text-slate-700 block mb-1">Expected Joining Date</label>
            <input
              type="date"
              required
              value={joiningDate}
              onChange={(e) => setJoiningDate(e.target.value)}
              className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          {/* Compensation / Stipend */}
          <div>
            <label className="font-semibold text-slate-700 block mb-1">
              Package / Stipend Structure
            </label>
            <input
              type="text"
              required
              value={packageOrStipend}
              onChange={(e) => setPackageOrStipend(e.target.value)}
              placeholder="e.g. ₹18 LPA CTC or ₹45,000 / month stipend"
              className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          {/* Terms and Conditions */}
          <div>
            <label className="font-semibold text-slate-700 block mb-1">
              Offer Terms & Academic Conditions
            </label>
            <textarea
              rows={3}
              value={terms}
              onChange={(e) => setTerms(e.target.value)}
              placeholder="Academic requirements, background verification, non-disclosure agreements..."
              className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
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
              className="px-4 py-2 rounded-lg font-semibold text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 shadow-sm transition flex items-center space-x-1.5"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>{isSubmitting ? 'Issuing Offer...' : 'Issue Formal Placement Offer'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
