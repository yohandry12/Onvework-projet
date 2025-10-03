// src/pages/JobDetail.jsx
import React, { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { apiService } from "../services/api";
import ApplicationForm from "../pages/ApplicationForm";
import { RefreshIcon } from "@heroicons/react/outline";
import ReportModal from "../components/UI/ReportModal";

const JobDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();

  const [job, setJob] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [activeApply, setActiveApply] = useState(false);
  const [isReportModalOpen, setIsReportModalOpen] = useState(false);

  useEffect(() => {
    let mounted = true;
    setLoading(true);
    apiService.jobs
      .getById(id)
      .then((data) => {
        if (!mounted) return;
        setJob(data);
        setError(null);
      })
      .catch((err) => {
        console.error("Erreur get job:", err);
        if (!mounted) return;
        setError("Impossible de charger la mission.");
        setJob(null);
      })
      .finally(() => {
        if (!mounted) return;
        setLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, [id]);

  // Helpers
  const formatDate = (iso) => {
    if (!iso) return "-";
    try {
      return new Date(iso).toLocaleDateString();
    } catch {
      return iso;
    }
  };

  const openMaps = () => {
    if (!job?.location?.coordinates?.length) return;
    const [lng, lat] = job.location.coordinates;
    const url = `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;
    window.open(url, "_blank");
  };

  const handleApplyClose = () => setActiveApply(false);
  const handleSubmitted = () => {
    // si tu veux afficher un toast, tu peux le faire ici
    setActiveApply(false);
  };

  if (loading) {
    return (
      <div className="container-custom py-10">
        <div className="text-center text-gray-600">Chargement...</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="container-custom py-10">
        <div className="max-w-3xl mx-auto">
          <div className="bg-red-50 border border-red-200 text-red-700 p-4 rounded">
            {error}
          </div>
          <div className="mt-4">
            <button
              onClick={() => navigate(-1)}
              className="px-4 py-2 rounded bg-gray-100 border text-gray-700"
            >
              Revenir
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!job) {
    return (
      <div className="container-custom py-10">
        <div className="text-center text-gray-600">Aucune donnée trouvée.</div>
      </div>
    );
  }

  const isCompleted = job.status === "filled";
  const isRepublished = !!job.clonedFrom;
  const handleApplyOpen = () => {
    // On ajoute une sécurité pour ne pas pouvoir ouvrir la modale si la mission est terminée
    if (isCompleted) return;
    setActiveApply(true);
  };

  // destructure common fields
  const {
    title,
    description,
    company,
    location,
    salary,
    type,
    createdAt,
    tags,
    requirements,
    applications,
    contact,
    duration,
  } = job;

  return (
    <div className="max-w-5xl mx-auto px-4 py-10">
      <div className="flex items-center justify-between mb-6">
        <div>
          <button
            onClick={() => navigate(-1)}
            className="inline-flex items-center gap-2 px-3 py-2 rounded-md border border-gray-200 bg-white text-sm"
          >
            ← Retour
          </button>
        </div>

        <div className="flex items-center gap-3">
          <button
            title="Partager"
            onClick={() => {
              const shareUrl = window.location.href;
              if (navigator.share) {
                navigator.share({ title, url: shareUrl }).catch(() => {});
              } else {
                navigator.clipboard.writeText(shareUrl);
                alert("Lien copié dans le presse-papier");
              }
            }}
            className="px-3 py-2 rounded-md border border-gray-200 bg-white text-sm"
          >
            Partager
          </button>
          <button
            onClick={() => setIsReportModalOpen(true)} // Ouvre la modale
            className="px-3 py-2 rounded-md border border-red-200 bg-white text-sm text-red-600 hover:bg-red-50"
          >
            Signaler
          </button>
        </div>
      </div>

      <div className="bg-white rounded-xl shadow-md border border-gray-100 overflow-hidden">
        <div className="p-6 md:p-8">
          <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-6">
            <div className="md:flex-1">
              <div className="flex items-center gap-3 mb-2">
                <h1
                  className={`text-2xl md:text-3xl font-bold ${
                    isCompleted ? "text-gray-600" : "text-gray-800"
                  }`}
                >
                  {job.title}
                </h1>

                {/* --- AJOUTER LES BADGES ICI --- */}
                {isRepublished && (
                  <span className="flex items-center bg-purple-100 text-purple-800 text-sm font-medium px-3 py-1 rounded-full">
                    <RefreshIcon className="w-4 h-4 mr-1" />
                    Republiée
                  </span>
                )}

                {isCompleted && (
                  <span className="bg-green-100 text-green-800 text-sm font-medium px-3 py-1 rounded-full">
                    Terminée
                  </span>
                )}
              </div>

              <div className="flex items-center gap-3 text-sm text-gray-500 mb-4 flex-wrap">
                {company && (
                  <span className="px-2 py-1 bg-gray-50 border rounded">
                    {company}
                  </span>
                )}
                {type && (
                  <span className="px-2 py-1 bg-gray-50 border rounded">
                    {type}
                  </span>
                )}
                {salary && (
                  <span className="px-2 py-1 bg-gray-50 border rounded">
                    Salaire: {salary}
                  </span>
                )}
                {createdAt && (
                  <span className="px-2 py-1 bg-gray-50 border rounded">
                    Publiée le : {formatDate(createdAt)}
                  </span>
                )}
                {applications && typeof applications.length === "number" && (
                  <span className="px-2 py-1 bg-gray-50 border rounded">
                    {applications.length} candidatures
                  </span>
                )}
                {duration && (
                  <span className="px-2 py-1 bg-gray-50 border rounded">
                    Durée: {duration}
                  </span>
                )}
              </div>

              <div className="text-gray-700 mb-4 whitespace-pre-line">
                {description}
              </div>

              {/* Requirements */}
              {requirements && (
                <div className="mt-4">
                  <h3 className="text-lg font-semibold text-gray-800 mb-3">
                    Exigences
                  </h3>

                  {/* Skills */}
                  {requirements?.skills && requirements.skills.length > 0 && (
                    <div className="flex flex-wrap gap-2 mb-3">
                      {requirements.skills.map((skill, i) => (
                        <span
                          key={i}
                          className="text-sm px-3 py-1 bg-blue-50 text-blue-700 rounded-full font-medium"
                        >
                          {skill}
                        </span>
                      ))}
                    </div>
                  )}

                  {/* Experience / Education / Languages */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm">
                    <div className="p-3 border rounded bg-gray-50">
                      <div className="text-xs text-gray-500">Expérience</div>
                      <div className="mt-1 font-medium text-gray-700">
                        {requirements.experience ?? "Non spécifiée"}
                      </div>
                    </div>

                    <div className="p-3 border rounded bg-gray-50">
                      <div className="text-xs text-gray-500">
                        Niveau d'études
                      </div>
                      <div className="mt-1 font-medium text-gray-700">
                        {requirements.education ?? "Non spécifiée"}
                      </div>
                    </div>

                    <div className="p-3 border rounded bg-gray-50">
                      <div className="text-xs text-gray-500">Langues</div>
                      <div className="mt-1 font-medium text-gray-700">
                        {requirements.languages &&
                        requirements.languages.length > 0
                          ? requirements.languages.join(", ")
                          : "Aucune"}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Tags */}
              {tags && tags.length > 0 && (
                <div className="mt-4">
                  <h4 className="text-sm text-gray-500 mb-2">Mots-clés</h4>
                  <div className="flex flex-wrap gap-2">
                    {tags.map((t, i) => (
                      <span
                        key={i}
                        className="text-xs px-2 py-1 bg-gray-100 rounded"
                      >
                        {t}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <aside className="w-full md:w-80 flex-shrink-0">
              <div className="border rounded-lg p-4 sticky top-6 bg-white">
                <div className="mb-4">
                  <div className="text-sm text-gray-500">Lieu</div>
                  <div className="mt-1 font-medium text-gray-700">
                    {location?.type ?? ""}
                    {location?.city ? `, ${location.city}` : ""}
                    {location?.country ? `, ${location.country}` : ""}
                  </div>

                  {location?.coordinates &&
                    location.coordinates.length === 2 && (
                      <button
                        onClick={openMaps}
                        className="mt-2 text-sm underline text-blue-600"
                      >
                        Ouvrir dans Google Maps
                      </button>
                    )}
                </div>

                <div className="mb-4">
                  <div className="text-sm text-gray-500">Entreprise</div>
                  <div className="mt-1 font-medium text-gray-700">
                    {job.client.company || job.client.name}
                  </div>
                  {contact?.email && (
                    <div className="text-sm text-gray-500 mt-2">
                      Contact:{" "}
                      <a
                        className="text-blue-600"
                        href={`mailto:${contact.email}`}
                      >
                        {contact.email}
                      </a>
                    </div>
                  )}
                </div>

                <div className="flex flex-col gap-2">
                  <button
                    onClick={handleApplyOpen}
                    disabled={isCompleted}
                    className="w-full px-4 py-2 bg-blue-600 text-white rounded-md font-semibold transition-colors disabled:bg-gray-300 disabled:cursor-not-allowed"
                  >
                    {isCompleted ? "Mission terminée" : "Postuler"}
                  </button>

                  <button
                    onClick={() => {
                      if (!contact?.email)
                        return alert("Aucun contact disponible");
                      window.location.href = `mailto:${contact.email}`;
                    }}
                    className="w-full px-4 py-2 border border-gray-200 rounded-md text-sm"
                  >
                    Contacter l'entreprise
                  </button>
                </div>
              </div>
            </aside>
          </div>
        </div>
      </div>

      {/* Modal d'application */}
      {activeApply && (
        <ApplicationForm
          jobId={id}
          onClose={handleApplyClose}
          onSubmitted={handleSubmitted}
        />
      )}

      {/* --- AJOUT DE LA MODALE DE SIGNALEMENT --- */}
      {isReportModalOpen && (
        <ReportModal
          contentId={id} // On passe l'ID de la mission
          contentType="Job" // On spécifie que c'est une mission
          onClose={() => setIsReportModalOpen(false)}
        />
      )}
    </div>
  );
};

export default JobDetail;
