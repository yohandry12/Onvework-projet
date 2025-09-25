import React, { useEffect, useState } from "react";
import axios from "axios";
import {
  CheckCircleIcon,
  XCircleIcon,
  ClockIcon,
  StarIcon,
  MailIcon,
  PhoneIcon,
  LocationMarkerIcon,
  UserCircleIcon,
  AcademicCapIcon,
  SparklesIcon,
  DocumentTextIcon, // Ajout pour la lettre de motivation
  CalendarIcon, // Ajout pour la disponibilité
  CurrencyDollarIcon, // Ajout pour le tarif
  LinkIcon,
} from "@heroicons/react/outline";
import { useAuth } from "../contexts/AuthContext";
import { apiService } from "../services/api";

export default function ManageApplications() {
  const { user } = useAuth();
  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(true);

  // State pour les modaux
  const [selectedJob, setSelectedJob] = useState(null);
  const [recommendationMessage, setRecommendationMessage] = useState("");

  // State pour gérer l'affichage du profil du candidat
  const [profileLoading, setProfileLoading] = useState(false);
  const [selectedApplication, setSelectedApplication] = useState(null);

  useEffect(() => {
    if (user?.role === "client") {
      fetchJobs();
    }
  }, [user]);

  const fetchJobs = async () => {
    try {
      // Utilisation de apiService pour la cohérence et la gestion des tokens
      const clientJobs = await apiService.jobs.getMyJobs();
      setJobs(clientJobs);
    } catch (err) {
      console.error("Erreur lors de la récupération des missions:", err);
    } finally {
      setLoading(false);
    }
  };

  const handleDecision = async (jobId, candidateId, status) => {
    try {
      const job = await apiService.jobs.getById(jobId);
      const application = job.applications.find(
        (app) => app.candidate._id === candidateId
      );
      if (!application) {
        console.error("Candidature non trouvée");
        return;
      }
      await apiService.applications.updateStatus(application._id, status);
      fetchJobs();
    } catch (err) {
      console.error(
        "Erreur lors de la mise à jour du statut:",
        err.response?.data || err
      );
    }
  };

  // Nouvelle fonction pour charger le profil complet
  const handleViewProfile = async (candidateId, application) => {
    // Affiche le modal immédiatement avec un état de chargement
    setSelectedApplication({ ...application, candidate: { _id: candidateId } }); // Stocke l'application
    setProfileLoading(true);
    try {
      // On utilise la méthode de l'apiService pour récupérer un profil par son ID
      const fullProfile = await apiService.users.getProfile(candidateId);
      // Met à jour l'objet avec le profil complet
      setSelectedApplication((prev) => ({
        ...prev,
        candidate: { ...prev.candidate, ...fullProfile },
      }));
    } catch (error) {
      console.error("Impossible de charger le profil du candidat:", error);
      // Optionnel : afficher une erreur dans le modal
      setSelectedApplication((prev) => ({
        ...prev,
        error: "Profil non disponible",
      }));
    } finally {
      setProfileLoading(false);
    }
  };

  const handleRecommend = async (jobId, employeeId) => {
    try {
      const payload = {
        employeeId: String(employeeId),
        message: recommendationMessage,
      };
      // Utilisation de apiService pour la cohérence
      await apiService.post(`/jobs/${jobId}/recommend`, payload);
      setRecommendationMessage("");
      fetchJobs();
    } catch (err) {
      console.error("Erreur lors de la recommandation:", err.response?.data);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-indigo-100 flex items-center justify-center">
        <div className="relative">
          <div className="w-16 h-16 border-4 border-blue-200 border-t-blue-600 rounded-full animate-spin"></div>
          <div
            className="absolute inset-0 w-16 h-16 border-4 border-transparent border-r-indigo-400 rounded-full animate-spin animate-reverse"
            style={{ animationDelay: "0.5s" }}
          ></div>
          <div className="mt-6 text-center">
            <p className="text-gray-600 font-medium">
              Chargement de vos missions...
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-indigo-100">
      <div className="relative bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-700 overflow-hidden">
        <div className="absolute inset-0 bg-black/20"></div>
        <div className="absolute inset-0">
          <div className="absolute top-0 left-1/4 w-72 h-72 bg-blue-400/30 rounded-full blur-3xl animate-pulse"></div>
          <div
            className="absolute bottom-0 right-1/4 w-96 h-96 bg-purple-400/20 rounded-full blur-3xl animate-pulse"
            style={{ animationDelay: "1s" }}
          ></div>
        </div>
        <div className="relative container mx-auto px-6 py-16">
          <div className="text-center max-w-4xl mx-auto">
            <h1 className="text-5xl font-bold text-white mb-4 leading-tight">
              Gestion des
              <span className="block bg-gradient-to-r from-yellow-300 via-pink-300 to-white bg-clip-text text-transparent">
                Candidatures
              </span>
            </h1>
            <p className="text-blue-100 text-xl mb-8 max-w-2xl mx-auto">
              Gérez vos missions et candidats avec une interface moderne et
              intuitive
            </p>
          </div>
        </div>
      </div>

      <div className="container mx-auto px-6 py-12">
        {jobs.length === 0 ? (
          <div className="text-center py-20">
            <div className="w-32 h-32 bg-gradient-to-br from-blue-100 to-indigo-200 rounded-full flex items-center justify-center mx-auto mb-8 shadow-lg">
              <svg
                className="h-16 w-16 text-blue-400"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={1.5}
                  d="M21 13.255A23.931 23.931 0 0112 15c-3.183 0-6.22-.62-9-1.745M16 6V4a2 2 0 00-2-2h-4a2 2 0 00-2-2v2m8 0V6a2 2 0 012 2v6a2 2 0 01-2 2H6a2 2 0 01-2-2V8a2 2 0 012-2V6"
                />
              </svg>
            </div>
            <h3 className="text-2xl font-bold text-gray-900 mb-3">
              Aucune mission trouvée
            </h3>
            <p className="text-gray-500 text-lg max-w-md mx-auto leading-relaxed">
              Vous n'avez encore aucune mission avec des candidatures.
            </p>
          </div>
        ) : (
          <div className="space-y-8">
            {jobs.map((job, index) => (
              <div
                key={job._id}
                className="group bg-white/80 backdrop-blur-sm shadow-xl rounded-3xl border border-white/50 overflow-hidden hover:shadow-2xl transition-all duration-500 hover:-translate-y-2"
                style={{
                  animation: `fadeInUp 0.6s ease-out ${index * 0.1}s both`,
                }}
              >
                <div className="relative bg-gradient-to-r from-gray-50 to-blue-50 p-8 border-b border-gray-100/50">
                  <h2 className="text-2xl font-bold text-gray-900 mb-3 group-hover:text-blue-600 transition-colors duration-300">
                    {job.title}
                  </h2>
                </div>

                <div className="p-8 space-y-8">
                  {/* Section Candidats en mission */}
                  <div>
                    <h3 className="text-xl font-bold text-gray-900 mb-6">
                      Candidats en mission
                    </h3>
                    {job.applications?.filter((a) => a.status === "accepted")
                      .length === 0 ? (
                      <p className="text-gray-500 font-medium">
                        Aucun candidat en cours de mission.
                      </p>
                    ) : (
                      <div className="grid gap-4 md:grid-cols-2">
                        {job.applications
                          .filter((a) => a.status === "accepted")
                          .map((app) => (
                            <div
                              key={app._id}
                              className="bg-gradient-to-br from-emerald-50 to-teal-50 border-2 border-emerald-200/50 rounded-2xl p-6 shadow-sm"
                            >
                              <button
                                onClick={() =>
                                  handleViewProfile(app.candidate._id, app)
                                }
                                className="font-bold text-gray-900 text-lg mb-1 text-left hover:text-blue-600 focus:outline-none focus:text-blue-700 transition-colors"
                              >
                                {`${app.candidate?.profile?.firstName || ""} ${
                                  app.candidate?.profile?.lastName || ""
                                }`}
                              </button>
                              <div className="flex space-x-3 mt-4">
                                <button
                                  onClick={() =>
                                    setSelectedJob({
                                      jobId: job._id,
                                      employeeId: app.candidate._id,
                                    })
                                  }
                                  className="flex-1 px-4 py-2.5 bg-amber-400 text-white rounded-xl font-semibold"
                                >
                                  <StarIcon className="h-4 w-4 mr-2 inline" />
                                  Recommander
                                </button>
                              </div>
                            </div>
                          ))}
                      </div>
                    )}
                  </div>

                  {/* Section Candidatures reçues */}
                  <div>
                    <h3 className="text-xl font-bold text-gray-900 mb-6">
                      Candidatures reçues
                    </h3>
                    {job.applications?.filter((a) => a.status === "pending")
                      .length === 0 ? (
                      <p className="text-gray-500 font-medium">
                        Aucune candidature en attente.
                      </p>
                    ) : (
                      <div className="grid gap-4 md:grid-cols-2">
                        {job.applications
                          .filter((a) => a.status === "pending")
                          .map((app) => (
                            <div
                              key={app._id}
                              className="bg-white border-2 border-gray-200/50 rounded-2xl p-6 shadow-sm"
                            >
                              <button
                                onClick={() =>
                                  handleViewProfile(app.candidate._id, app)
                                }
                                className="font-bold text-gray-900 text-lg mb-1 text-left hover:text-blue-600 focus:outline-none focus:text-blue-700 transition-colors"
                              >
                                {`${app.candidate?.profile?.firstName || ""} ${
                                  app.candidate?.profile?.lastName || ""
                                }`}
                              </button>
                              <div className="flex space-x-2 mt-4">
                                <button
                                  onClick={() =>
                                    handleDecision(
                                      job._id,
                                      app.candidate._id,
                                      "accepted"
                                    )
                                  }
                                  className="flex-1 px-4 py-2.5 bg-emerald-500 text-white rounded-xl font-semibold"
                                >
                                  <CheckCircleIcon className="h-4 w-4 mr-2 inline" />
                                  Accepter
                                </button>
                                <button
                                  onClick={() =>
                                    handleDecision(
                                      job._id,
                                      app.candidate._id,
                                      "rejected"
                                    )
                                  }
                                  className="flex-1 px-4 py-2.5 bg-red-500 text-white rounded-xl font-semibold"
                                >
                                  <XCircleIcon className="h-4 w-4 mr-2 inline" />
                                  Refuser
                                </button>
                              </div>
                            </div>
                          ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* MODAL COMPLET : PROFIL + CANDIDATURE */}
        {selectedApplication && (
          <div className="fixed inset-0 bg-black/60 backdrop-blur-md flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-2xl shadow-2xl w-full max-w-4xl transform transition-all duration-300 scale-100 border overflow-hidden">
              {profileLoading || !selectedApplication.candidate.profile ? (
                <div className="h-[70vh] flex items-center justify-center">
                  <div className="w-12 h-12 border-4 border-blue-200 border-t-blue-600 rounded-full animate-spin"></div>
                </div>
              ) : (
                <>
                  <div className="p-6 border-b flex items-center justify-between bg-gray-50/50">
                    <div className="flex items-center space-x-4">
                      <div className="w-12 h-12 bg-blue-600 rounded-full flex items-center justify-center text-white text-xl font-bold">
                        {selectedApplication.candidate.profile.firstName?.charAt(
                          0
                        )}
                        {selectedApplication.candidate.profile.lastName?.charAt(
                          0
                        )}
                      </div>
                      <div>
                        <h2 className="text-xl font-bold text-gray-900">
                          {selectedApplication.candidate.profile.fullName}
                        </h2>
                      </div>
                    </div>
                    <button
                      onClick={() => setSelectedApplication(null)}
                      className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-full"
                    >
                      <XCircleIcon className="h-6 w-6" />
                    </button>
                  </div>

                  <div className="p-8 grid grid-cols-1 md:grid-cols-5 gap-8 max-h-[80vh] overflow-y-auto">
                    {/* Colonne de gauche (Profil) */}
                    <div className="md:col-span-2 space-y-6 pr-6 border-r">
                      <h3 className="font-semibold text-gray-800 text-lg">
                        Profil du candidat
                      </h3>
                      <div className="space-y-4">
                        <div className="flex items-start space-x-3 text-sm">
                          <MailIcon className="h-5 w-5 text-gray-400 mt-0.5" />
                          <div>
                            <p className="font-medium text-gray-500">Email</p>
                            <p className="text-gray-800">
                              {selectedApplication.candidate.email}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-start space-x-3 text-sm">
                          <PhoneIcon className="h-5 w-5 text-gray-400 mt-0.5" />
                          <div>
                            <p className="font-medium text-gray-500">
                              Téléphone
                            </p>
                            <p className="text-gray-800">
                              {selectedApplication.candidate.profile.phone ||
                                "Non renseigné"}
                            </p>
                          </div>
                        </div>
                        <h3 className="font-semibold text-gray-800 pt-4">
                          Biographie
                        </h3>
                        <div className="text-sm text-gray-600 leading-relaxed">
                          {selectedApplication.candidate.profile.bio ||
                            "Aucune biographie."}
                        </div>

                        <h3 className="font-semibold text-gray-800 pt-4">
                          Diplômes
                        </h3>
                        <div className="text-sm text-gray-600 leading-relaxed">
                          {selectedApplication.candidate.profile.diplomas
                            ?.length > 0 ? (
                            <ul className="space-y-2">
                              {selectedApplication.candidate.profile.diplomas.map(
                                (diploma, idx) => (
                                  <li key={idx} className="flex items-center">
                                    <AcademicCapIcon className="h-5 w-5 text-gray-400 mr-2 flex-shrink-0" />
                                    <p className="text-gray-800 font-medium">
                                      {diploma.type ||
                                        "Type de diplôme non spécifié"}
                                    </p>
                                  </li>
                                )
                              )}
                            </ul>
                          ) : (
                            <p className="text-sm text-gray-500">
                              Aucun diplôme ajouté.
                            </p>
                          )}
                        </div>

                        <h3 className="font-semibold text-gray-800 pt-4">
                          Compétences
                        </h3>
                        <div className="flex flex-wrap gap-2">
                          {selectedApplication.candidate.profile.skills
                            ?.length > 0 ? (
                            selectedApplication.candidate.profile.skills.map(
                              (skill, idx) => (
                                <span
                                  key={idx}
                                  className="px-3 py-1 text-xs bg-blue-100 text-blue-800 rounded-full font-medium"
                                >
                                  {skill}
                                </span>
                              )
                            )
                          ) : (
                            <p className="text-sm text-gray-500">
                              Aucune compétence.
                            </p>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Colonne de droite (Détails de la candidature) */}
                    <div className="md:col-span-3 space-y-6">
                      <h3 className="font-semibold text-gray-800 text-lg">
                        Détails de la candidature
                      </h3>
                      <div>
                        <div className="flex items-center text-gray-700 mb-2">
                          <DocumentTextIcon className="h-5 w-5 mr-2" />
                          <h4 className="font-semibold">
                            Lettre de motivation
                          </h4>
                        </div>
                        <div className="text-sm text-gray-600 leading-relaxed bg-gray-50 p-4 rounded-lg border max-h-40 overflow-y-auto">
                          {selectedApplication.coverLetter || "Non fournie."}
                        </div>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                        <div>
                          <div className="flex items-center text-gray-700 mb-2">
                            <CalendarIcon className="h-5 w-5 mr-2" />
                            <h4 className="font-semibold">Disponibilité</h4>
                          </div>
                          <p className="text-sm text-gray-800">
                            <strong>Date de début:</strong>{" "}
                            {new Date(
                              selectedApplication.availability?.startDate
                            ).toLocaleDateString()}
                          </p>
                          <p className="text-sm text-gray-800">
                            <strong>Heures/semaine:</strong>{" "}
                            {selectedApplication.availability?.hoursPerWeek}
                          </p>
                        </div>
                        <div>
                          <div className="flex items-center text-gray-700 mb-2">
                            <CurrencyDollarIcon className="h-5 w-5 mr-2" />
                            <h4 className="font-semibold">Tarif Proposé</h4>
                          </div>
                          <p className="text-sm text-gray-800">
                            <strong>Montant:</strong>{" "}
                            {selectedApplication.proposedRate?.amount} FCFA
                          </p>
                          <p className="text-sm text-gray-800">
                            <strong>Type:</strong>{" "}
                            {selectedApplication.proposedRate?.type}
                          </p>
                        </div>
                      </div>
                      <div>
                        <div className="flex items-center text-gray-700 mb-2">
                          <LinkIcon className="h-5 w-5 mr-2" />
                          <h4 className="font-semibold">Pièces Jointes</h4>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {selectedApplication.attachments?.length > 0 ? (
                            selectedApplication.attachments.map((file, idx) => (
                              <a
                                key={idx}
                                href={file.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="px-3 py-1 text-xs bg-green-100 text-green-800 rounded-full font-medium hover:bg-green-200"
                              >
                                {file.name || `Pièce jointe ${idx + 1}`}
                              </a>
                            ))
                          ) : (
                            <p className="text-sm text-gray-500">
                              Aucune pièce jointe.
                            </p>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        )}

        {/* Modal Recommandation */}
        {selectedJob && (
          <div className="fixed inset-0 bg-black/60 backdrop-blur-md flex items-center justify-center z-50 p-4">
            <div className="bg-white/95 backdrop-blur-xl rounded-3xl shadow-2xl w-full max-w-2xl transform transition-all duration-500 scale-100 border border-white/50">
              <div className="relative bg-gradient-to-r from-blue-500 to-indigo-600 p-8 rounded-t-3xl">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-2xl font-bold text-white mb-2">
                      Recommandation
                    </h2>
                    <p className="text-blue-100">
                      Rédigez une recommandation personnalisée
                    </p>
                  </div>
                  <button
                    onClick={() => setSelectedJob(null)}
                    className="p-3 text-white/80 hover:text-white hover:bg-white/20 rounded-2xl"
                  >
                    <svg
                      className="h-6 w-6"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M6 18L18 6M6 6l12 12"
                      />
                    </svg>
                  </button>
                </div>
              </div>
              <div className="p-8">
                <textarea
                  value={recommendationMessage}
                  onChange={(e) => setRecommendationMessage(e.target.value)}
                  placeholder="Décrivez les qualités du candidat..."
                  className="w-full border-2 border-gray-200 rounded-2xl p-4 min-h-[140px]"
                  rows="6"
                />
              </div>
              <div className="bg-gray-50/50 px-8 py-6 rounded-b-3xl flex justify-end space-x-4">
                <button
                  onClick={() => setSelectedJob(null)}
                  className="px-6 py-3 text-gray-700 bg-white border-2 border-gray-200 rounded-2xl font-semibold"
                >
                  Annuler
                </button>
                <button
                  onClick={() => {
                    handleRecommend(selectedJob.jobId, selectedJob.employeeId);
                    setSelectedJob(null);
                  }}
                  disabled={!recommendationMessage.trim()}
                  className="px-8 py-3 bg-gradient-to-r from-blue-500 to-indigo-600 text-white rounded-2xl font-semibold disabled:from-gray-400"
                >
                  Envoyer
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      <style>{`
        @keyframes fadeInUp {
          from { opacity: 0; transform: translateY(30px); }
          to { opacity: 1; transform: translateY(0); }
        }
        .animate-reverse { animation-direction: reverse; }
      `}</style>
    </div>
  );
}
