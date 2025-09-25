// src/pages/MyApplications.jsx

import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { apiService } from "../services/api";
import {
  CheckCircleIcon,
  ClockIcon,
  XCircleIcon,
  BriefcaseIcon,
} from "@heroicons/react/outline";

// ### CORRECTION : Le nom du composant commence par une majuscule ###
const ApplicationCard = ({ application, onWithdraw }) => {
  const { job, status } = application;

  const statusInfo = {
    accepted: {
      text: "Acceptée",
      icon: <CheckCircleIcon className="h-5 w-5 text-green-500" />,
      bgColor: "bg-green-50",
      textColor: "text-green-800",
    },
    pending: {
      text: "En attente",
      icon: <ClockIcon className="h-5 w-5 text-yellow-500" />,
      bgColor: "bg-yellow-50",
      textColor: "text-yellow-800",
    },
    rejected: {
      text: "Refusée",
      icon: <XCircleIcon className="h-5 w-5 text-red-500" />,
      bgColor: "bg-red-50",
      textColor: "text-red-800",
    },
  };

  const currentStatus = statusInfo[status] || statusInfo.pending;

  const handleWithdraw = async () => {
    if (
      window.confirm("Êtes-vous sûr de vouloir retirer votre candidature ?")
    ) {
      try {
        await apiService.applications.withdraw(application._id);
        alert("Candidature retirée avec succès.");
        onWithdraw(application._id);
      } catch (error) {
        alert("Erreur lors du retrait de la candidature.");
      }
    }
  };

  if (!job) {
    // Sécurité au cas où une candidature n'aurait pas de job lié
    return null;
  }

  return (
    <div className="bg-white rounded-lg shadow-md p-6 border border-gray-100 hover:shadow-lg transition-shadow">
      <div className="flex flex-col md:flex-row justify-between">
        <div>
          <h3 className="text-xl font-bold text-gray-900">{job.title}</h3>
          <p className="text-sm text-gray-500 mt-1">
            {job.client?._id?.profile?.company ||
              job.client?._id?.profile?.fullName ||
              "Entreprise inconnue"}
          </p>
        </div>
        <div
          className={`mt-4 md:mt-0 flex items-center gap-2 px-3 py-1 rounded-full h-fit text-sm ${currentStatus.bgColor} ${currentStatus.textColor}`}
        >
          {currentStatus.icon}
          <span className="font-semibold capitalize">{currentStatus.text}</span>
        </div>
      </div>
      <p className="text-gray-600 my-4 line-clamp-2">{job.description}</p>
      <div className="flex justify-end gap-3 mt-4">
        {status === "pending" && (
          <button
            onClick={handleWithdraw}
            className="px-4 py-2 text-sm font-semibold text-red-700 bg-red-100 rounded-lg hover:bg-red-200"
          >
            Retirer ma candidature
          </button>
        )}
        <Link
          to={`/jobs/${job._id}`}
          className="px-4 py-2 text-sm font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700"
        >
          Voir l'offre
        </Link>
      </div>
    </div>
  );
};

const MyApplications = () => {
  const [applications, setApplications] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchApplications = async () => {
      try {
        const data = await apiService.applications.getByUser();
        setApplications(data);
      } catch (error) {
        console.error("Erreur fetching applications:", error);
      } finally {
        setLoading(false);
      }
    };
    fetchApplications();
  }, []);

  const handleApplicationWithdrawn = (withdrawnAppId) => {
    setApplications((prev) => prev.filter((app) => app._id !== withdrawnAppId));
  };

  const acceptedApps = applications.filter((app) => app.status === "accepted");
  const pendingApps = applications.filter((app) => app.status === "pending");
  const otherApps = applications.filter(
    (app) => app.status !== "accepted" && app.status !== "pending"
  );

  if (loading) {
    return (
      <div className="text-center py-10">Chargement de vos candidatures...</div>
    );
  }

  return (
    <div className="container mx-auto px-4 py-8">
      <h1 className="text-3xl font-bold text-gray-900 mb-8">
        Mes Candidatures
      </h1>

      {applications.length === 0 ? (
        <div className="text-center bg-white p-10 rounded-lg shadow-sm">
          <BriefcaseIcon className="mx-auto h-12 w-12 text-gray-400" />
          <h3 className="mt-2 text-lg font-medium text-gray-900">
            Aucune candidature trouvée
          </h3>
          <p className="mt-1 text-sm text-gray-500">
            Vous n'avez postulé à aucune offre pour le moment.
          </p>
          <div className="mt-6">
            <Link
              to="/jobs"
              className="btn btn-primary bg-blue-600 text-white px-5 py-2.5 rounded-lg"
            >
              Trouver des missions
            </Link>
          </div>
        </div>
      ) : (
        <div className="space-y-12">
          <section>
            <h2 className="text-2xl font-semibold text-gray-800 mb-4 border-b pb-2">
              Missions Acceptées
            </h2>
            {acceptedApps.length > 0 ? (
              <div className="grid gap-6">
                {acceptedApps.map((app) => (
                  <ApplicationCard
                    key={app._id}
                    application={app}
                    onWithdraw={handleApplicationWithdrawn}
                  />
                ))}
              </div>
            ) : (
              <p className="text-gray-500">
                Aucune de vos candidatures n'a été acceptée pour le moment.
              </p>
            )}
          </section>

          <section>
            <h2 className="text-2xl font-semibold text-gray-800 mb-4 border-b pb-2">
              Candidatures en Attente
            </h2>
            {pendingApps.length > 0 ? (
              <div className="grid gap-6">
                {pendingApps.map((app) => (
                  <ApplicationCard
                    key={app._id}
                    application={app}
                    onWithdraw={handleApplicationWithdrawn}
                  />
                ))}
              </div>
            ) : (
              <p className="text-gray-500">
                Vous n'avez aucune candidature en attente de réponse.
              </p>
            )}
          </section>

          <section>
            <h2 className="text-2xl font-semibold text-gray-800 mb-4 border-b pb-2">
              Historique
            </h2>
            {otherApps.length > 0 ? (
              <div className="grid gap-6">
                {otherApps.map((app) => (
                  <ApplicationCard
                    key={app._id}
                    application={app}
                    onWithdraw={handleApplicationWithdrawn}
                  />
                ))}
              </div>
            ) : (
              <p className="text-gray-500">
                Aucun historique de candidatures refusées ou retirées.
              </p>
            )}
          </section>
        </div>
      )}
    </div>
  );
};

export default MyApplications;
