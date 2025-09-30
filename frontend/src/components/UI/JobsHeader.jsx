// src/components/JobsHeader.jsx
import React, { useMemo } from "react";
import { CheckCircleIcon } from "@heroicons/react/solid"; // ou outline si tu préfères
import PropTypes from "prop-types";

/**
 * JobsHeader
 * Props:
 *  - jobs: array of job objects
 *  - stats: { totalApplications, pending, accepted } (any missing => 0)
 *  - selectedJobId: optional id of job to display detailed header (falls back to first job)
 */
const plural = (n, singular, pluralForm) =>
  n > 1 ? pluralForm || `${singular}s` : singular;

export default function JobsHeader({
  jobs = [],
  stats = {},
  selectedJobId = null,
}) {
  const safeStats = {
    totalApplications: stats.totalApplications ?? stats.totalApplications ?? 0,
    pending: stats.pending ?? 0,
    accepted: stats.accepted ?? 0,
  };

  // pick job to display in the detailed header (if any)
  const selectedJob = useMemo(() => {
    if (!jobs || jobs.length === 0) return null;
    if (selectedJobId)
      return (
        jobs.find((j) => String(j._id || j.id) === String(selectedJobId)) ||
        jobs[0]
      );
    return jobs[0];
  }, [jobs, selectedJobId]);

  return (
    <header className="bg-white border-b border-gray-200">
      <div className="max-w-7xl mx-auto px-6 py-6">
        {/* Stats bar */}
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="flex flex-wrap items-center gap-6 text-sm">
            <div className="flex items-center gap-2">
              <div className="w-2 h-2 bg-gray-400 rounded-full" />
              <span className="font-medium">
                {jobs.length} {plural(jobs.length, "offre")}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <div className="w-2 h-2 bg-blue-600 rounded-full" />
              <span className="font-medium">
                {safeStats.totalApplications}{" "}
                {plural(safeStats.totalApplications, "candidature")}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <div className="w-2 h-2 bg-orange-500 rounded-full" />
              <span className="font-medium">
                {safeStats.pending} {plural(safeStats.pending, "candidature")}{" "}
                en attente
              </span>
            </div>

            <div className="flex items-center gap-2">
              <div className="w-2 h-2 bg-green-600 rounded-full" />
              <span className="font-medium">
                {safeStats.accepted} {plural(safeStats.accepted, "candidat")}{" "}
                retenu{safeStats.accepted > 1 ? "s" : ""}
              </span>
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}

JobsHeader.propTypes = {
  jobs: PropTypes.array,
  stats: PropTypes.object,
  selectedJobId: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
};
