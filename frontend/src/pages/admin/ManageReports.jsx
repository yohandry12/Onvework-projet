import React, { useState, useEffect, useCallback } from "react";
import { Link } from "react-router-dom";
import { apiService } from "../../services/api";
import {
  CheckCircleIcon,
  XCircleIcon,
  EyeIcon,
} from "@heroicons/react/outline";

const ManageReports = () => {
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const fetchReports = useCallback(async () => {
    setLoading(true);
    try {
      const data = await apiService.reports.getAllForAdmin();
      setReports(data);
    } catch (err) {
      setError("Impossible de charger les signalements.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchReports();
  }, [fetchReports]);

  const handleUpdateStatus = async (reportId, status) => {
    // Confirmation pour une action importante
    if (
      !window.confirm(
        `Voulez-vous vraiment marquer ce signalement comme "${status}" ?`
      )
    ) {
      return;
    }

    try {
      await apiService.reports.updateStatus(reportId, status);
      // On retire le signalement traité de la liste sans recharger toute la page
      setReports((prev) => prev.filter((report) => report._id !== reportId));
    } catch (err) {
      alert("Erreur lors de la mise à jour du statut.");
      console.error(err);
    }
  };

  if (loading)
    return (
      <div className="text-center p-8">
        Chargement des signalements en attente...
      </div>
    );
  if (error) return <div className="text-center p-8 text-red-500">{error}</div>;

  return (
    <div className="container mx-auto px-4 py-8">
      <h1 className="text-3xl font-bold text-gray-900 mb-6">
        Gestion des Signalements
      </h1>

      <div className="bg-white shadow-md rounded-lg overflow-hidden">
        <table className="min-w-full divide-y divide-gray-200">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                Contenu Signalé
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                Raison
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                Signalé par
              </th>
              <th className="px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase">
                Actions
              </th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-gray-200">
            {reports.length === 0 ? (
              <tr>
                <td colSpan="4" className="text-center py-10 text-gray-500">
                  Aucun signalement en attente.
                </td>
              </tr>
            ) : (
              reports.map((report) => (
                <tr key={report._id}>
                  <td className="px-6 py-4">
                    <div className="text-sm font-medium text-gray-900">
                      {/* Lien vers le contenu signalé */}
                      <Link
                        to={`/jobs/${report.contentId._id}`}
                        target="_blank"
                        className="text-blue-600 hover:underline"
                      >
                        {report.contentId.title || "Contenu Inconnu"}
                      </Link>
                    </div>
                    <div className="text-sm text-gray-500">
                      {report.contentType}
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <div className="text-sm font-semibold text-red-600">
                      {report.reason}
                    </div>
                    {report.comment && (
                      <p className="text-xs text-gray-500 mt-1 italic">
                        "{report.comment}"
                      </p>
                    )}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                    {report.reporter?.profile?.firstName ||
                      "Utilisateur Anonyme"}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-center text-sm font-medium space-x-2">
                    <button
                      onClick={() => handleUpdateStatus(report._id, "resolved")}
                      title="Marquer comme Résolu (action prise)"
                      className="p-2 rounded-full text-green-600 bg-green-100 hover:bg-green-200"
                    >
                      <CheckCircleIcon className="h-5 w-5" />
                    </button>
                    <button
                      onClick={() =>
                        handleUpdateStatus(report._id, "dismissed")
                      }
                      title="Rejeter le signalement (aucune action)"
                      className="p-2 rounded-full text-red-600 bg-red-100 hover:bg-red-200"
                    >
                      <XCircleIcon className="h-5 w-5" />
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default ManageReports;
