import React from 'react';
import {
  BookOpen,
  Clock,
  ExternalLink,
  CheckCircle2,
  PlayCircle,
  X,
  Layers,
  Award,
  AlertCircle,
} from 'lucide-react';
import { LearningProgress, LearningResource } from '../../types/learning';

interface ResourceDetailModalProps {
  resource: LearningResource | null;
  progress?: LearningProgress;
  onClose: () => void;
  onStart: (resourceId: string) => void;
  onComplete: (resourceId: string) => void;
}

export const ResourceDetailModal: React.FC<ResourceDetailModalProps> = ({
  resource,
  progress,
  onClose,
  onStart,
  onComplete,
}) => {
  if (!resource) return null;

  const isCompleted = progress?.status === 'COMPLETED';
  const isInProgress = progress?.status === 'IN_PROGRESS';

  return (
    <div
      id="modal-resource-detail-backdrop"
      className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        id={`modal-resource-${resource.id}`}
        className="bg-white rounded-2xl max-w-2xl w-full shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[90vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="p-6 border-b border-slate-100 flex items-start justify-between bg-slate-50/50">
          <div className="space-y-1 pr-6">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200">
                {resource.skillName}
              </span>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-slate-100 text-slate-700">
                {resource.resourceType}
              </span>
              {resource.difficulty && (
                <span className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-amber-50 text-amber-700 border border-amber-200">
                  {resource.difficulty}
                </span>
              )}
            </div>
            <h2 className="text-xl font-bold text-slate-900 tracking-tight">
              {resource.title}
            </h2>
            {resource.provider && (
              <p className="text-sm text-slate-500 font-medium">
                Provided by {resource.provider}
              </p>
            )}
          </div>
          <button
            id="btn-close-resource-modal"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-100 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-6 space-y-6 overflow-y-auto">
          {/* Progress Status Banner */}
          <div className="flex items-center justify-between p-4 rounded-xl border bg-slate-50">
            <div className="flex items-center space-x-3">
              {isCompleted ? (
                <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
                  <CheckCircle2 className="w-5 h-5" />
                </div>
              ) : isInProgress ? (
                <div className="w-10 h-10 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center">
                  <PlayCircle className="w-5 h-5" />
                </div>
              ) : (
                <div className="w-10 h-10 rounded-xl bg-slate-200 text-slate-600 flex items-center justify-center">
                  <BookOpen className="w-5 h-5" />
                </div>
              )}
              <div>
                <p className="text-xs uppercase font-bold tracking-wider text-slate-500">
                  Learning Status
                </p>
                <p className="text-sm font-semibold text-slate-900">
                  {isCompleted
                    ? 'Completed'
                    : isInProgress
                    ? 'In Progress'
                    : 'Not Started'}
                </p>
                {progress?.startedAt && (
                  <p className="text-xs text-slate-500">
                    Started on {new Date(progress.startedAt).toLocaleDateString()}
                  </p>
                )}
                {progress?.completedAt && (
                  <p className="text-xs text-emerald-700 font-medium">
                    Finished on {new Date(progress.completedAt).toLocaleDateString()}
                  </p>
                )}
              </div>
            </div>

            {resource.estimatedHours && (
              <div className="flex items-center space-x-1.5 text-xs text-slate-600 font-medium bg-white px-3 py-1.5 rounded-lg border border-slate-200 shadow-sm">
                <Clock className="w-4 h-4 text-slate-400" />
                <span>~{resource.estimatedHours} hrs</span>
              </div>
            )}
          </div>

          {/* Description */}
          {resource.description && (
            <div className="space-y-2">
              <h3 className="text-xs uppercase font-bold tracking-wider text-slate-500">
                Resource Overview
              </h3>
              <p className="text-sm text-slate-700 leading-relaxed">
                {resource.description}
              </p>
            </div>
          )}

          {/* External Resource Link */}
          <div className="p-4 rounded-xl border border-slate-200 bg-white space-y-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <ExternalLink className="w-4 h-4 text-indigo-600" />
                <span className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                  Official Resource URL
                </span>
              </div>
              <a
                id={`btn-open-external-${resource.id}`}
                href={resource.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center space-x-1 text-xs font-semibold text-indigo-600 hover:text-indigo-800 transition"
              >
                <span>Visit External Website</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
            <p className="text-xs text-slate-500 font-mono break-all bg-slate-50 p-2 rounded-lg border border-slate-100">
              {resource.url}
            </p>
          </div>

          {/* Educational Evidence Policy Notice */}
          <div className="p-3.5 rounded-xl bg-amber-50/80 border border-amber-200 text-xs text-amber-900 flex items-start space-x-2.5">
            <AlertCircle className="w-4 h-4 text-amber-600 flex-shrink-0 mt-0.5" />
            <div className="space-y-0.5">
              <p className="font-semibold text-amber-950">
                Learning Evidence Policy
              </p>
              <p className="text-amber-800 leading-relaxed">
                Completing external courses or tutorials records self-directed learning evidence. Per academic integrity standards, completing learning resources does not automatically alter your skill proficiency score or grant verified institutional credentials.
              </p>
            </div>
          </div>
        </div>

        {/* Modal Footer Actions */}
        <div className="p-6 border-t border-slate-100 bg-slate-50 flex items-center justify-between">
          <button
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium text-slate-700 hover:text-slate-900 transition"
          >
            Close
          </button>

          <div className="flex items-center space-x-3">
            {!isCompleted && !isInProgress && (
              <button
                id={`btn-start-resource-${resource.id}`}
                onClick={() => onStart(resource.id)}
                className="inline-flex items-center space-x-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-semibold transition shadow-sm"
              >
                <PlayCircle className="w-4 h-4" />
                <span>Start Learning</span>
              </button>
            )}

            {isInProgress && (
              <>
                <a
                  href={resource.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center space-x-1 px-3 py-2 rounded-xl bg-white border border-slate-300 text-slate-700 hover:bg-slate-50 text-sm font-medium transition"
                >
                  <ExternalLink className="w-4 h-4 text-slate-500" />
                  <span>Continue Learning</span>
                </a>
                <button
                  id={`btn-complete-resource-${resource.id}`}
                  onClick={() => onComplete(resource.id)}
                  className="inline-flex items-center space-x-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold transition shadow-sm"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Mark as Completed</span>
                </button>
              </>
            )}

            {isCompleted && (
              <div className="inline-flex items-center space-x-1.5 px-4 py-2 rounded-xl bg-emerald-50 text-emerald-700 text-sm font-semibold border border-emerald-200">
                <CheckCircle2 className="w-4 h-4" />
                <span>Completed</span>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
