import React, { useState, useEffect, useCallback } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import { useSocket } from "../contexts/SocketContext";
import {
  BriefcaseIcon,
  UserGroupIcon,
  DocumentTextIcon,
  ChartBarIcon,
  ClockIcon,
  CheckCircleIcon,
  XCircleIcon,
  EyeIcon,
  PlusIcon,
  BellIcon,
  StarIcon,
  TrendingUpIcon,
  CalendarIcon,
  LocationMarkerIcon, // ✅ v1 au lieu de MapPinIcon
} from "@heroicons/react/outline";
import Modal from "../components/UI/Modal";
import CreateJob from "./CreateJob";
import { apiService } from "../services/api";
// Créons un petit composant pour le style du badge
const RecommendationBadge = ({ badge }) => {
  if (!badge || badge === "Aucun") return null;

  const badgeStyles = {
    Bronze: {
      bg: "bg-orange-100",
      text: "text-orange-800",
      icon: "text-orange-500",
    },
    Argent: { bg: "bg-gray-200", text: "text-gray-800", icon: "text-gray-500" },
    Or: {
      bg: "bg-yellow-100",
      text: "text-yellow-800",
      icon: "text-yellow-500",
    },
  };

  const style = badgeStyles[badge] || badgeStyles.Bronze;

  return (
    <div
      className={`mt-2 inline-flex items-center px-3 py-1 rounded-full text-sm font-medium ${style.bg} ${style.text}`}
    >
      <StarIcon className={`w-5 h-5 mr-2 ${style.icon}`} />
      Badge de Recommandation : {badge}
    </div>
  );
};

const Dashboard = () => {
  const { user } = useAuth();
  const [stats, setStats] = useState(null);
  const { socket } = useSocket();
  const [recentActivity, setRecentActivity] = useState([]);
  const [loading, setLoading] = useState(true);
  const [openCreateJob, setOpenCreateJob] = useState(false);

  // Mettre la fonction de fetch dans un useCallback pour la stabilité
  const fetchDashboardData = useCallback(async () => {
    try {
      // Remplacer les données simulées par un vrai appel API
      const response = await apiService.dashboard.getStats();
      if (response.success) {
        setStats(response.stats);
      }
    } catch (error) {
      console.error(
        "Erreur lors du chargement des données du dashboard:",
        error
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (user) {
      setLoading(true);
      fetchDashboardData();
    }
  }, [user, fetchDashboardData]);

  // Nouvel useEffect pour écouter les mises à jour via socket
  useEffect(() => {
    if (socket) {
      const handleApplicationUpdate = (data) => {
        console.log(
          "Mise à jour de candidature reçue, rafraîchissement des stats...",
          data
        );
        // Quand le statut d'une candidature change, re-fetcher les stats
        fetchDashboardData();
      };

      socket.on("application-updated", handleApplicationUpdate);

      // Nettoyage de l'écouteur
      return () => {
        socket.off("application-updated", handleApplicationUpdate);
      };
    }
  }, [socket, fetchDashboardData]);

  const CandidateDashboard = () => (
    <div className="space-y-6">
      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="bg-white rounded-lg shadow p-6">
          <div className="flex items-center">
            <div className="flex-shrink-0">
              <DocumentTextIcon className="h-8 w-8 text-blue-500" />
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-500">Candidatures</p>
              <p className="text-2xl font-bold text-gray-900">
                {stats?.totalApplications}
              </p>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg shadow p-6">
          <div className="flex items-center">
            <div className="flex-shrink-0">
              <ClockIcon className="h-8 w-8 text-yellow-500" />
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-500">En attente</p>
              <p className="text-2xl font-bold text-gray-900">
                {stats?.pendingApplications}
              </p>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg shadow p-6">
          <div className="flex items-center">
            <div className="flex-shrink-0">
              <CalendarIcon className="h-8 w-8 text-purple-500" />
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-500">Entretiens</p>
              <p className="text-2xl font-bold text-gray-900">
                {stats?.interviewsScheduled}
              </p>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg shadow p-6">
          <div className="flex items-center">
            <div className="flex-shrink-0">
              <CheckCircleIcon className="h-8 w-8 text-green-500" />
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-500">Acceptées</p>
              <p className="text-2xl font-bold text-gray-900">
                {stats?.acceptedApplications}
              </p>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg shadow p-6">
          <div className="flex items-center">
            <div className="flex-shrink-0">
              <EyeIcon className="h-8 w-8 text-indigo-500" />
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-500">Vues profil</p>
              <p className="text-2xl font-bold text-gray-900">
                {stats?.profileViews}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Actions rapides */}
      <div className="bg-white rounded-lg shadow p-6">
        <h2 className="text-lg font-semibold text-gray-900 mb-4">
          Actions rapides
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Link
            to="/jobs"
            className="flex items-center p-4 border-2 border-dashed border-gray-300 rounded-lg hover:border-green-400 hover:bg-green-50 transition-colors"
          >
            <BriefcaseIcon className="h-6 w-6 text-blue-500 mr-3" />
            <span className="text-gray-700">Rechercher des emplois</span>
          </Link>
          <Link
            to="/profile" // ou la route vers la page de modification de profil
            className="flex items-center p-4 border-2 border-dashed border-gray-300 rounded-lg hover:border-green-400 hover:bg-green-50 transition-colors"
          >
            <UserGroupIcon className="h-6 w-6 text-green-500 mr-3" />
            <span className="text-gray-700">mettre à jour le profil</span>
          </Link>
          <Link
            to="/my-applications"
            className="flex items-center p-4 border-2 border-dashed border-gray-300 rounded-lg hover:border-purple-400 hover:bg-purple-50 transition-colors"
          >
            <DocumentTextIcon className="h-6 w-6 text-purple-500 mr-3" />
            <span className="text-gray-700">gérer les candidatures</span>
          </Link>
        </div>
      </div>
    </div>
  );

  const ClientDashboard = () => (
    <div className="space-y-6">
      {/* Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        <div className="bg-white rounded-lg shadow p-6">
          <div className="flex items-center">
            <div className="flex-shrink-0">
              <BriefcaseIcon className="h-8 w-8 text-blue-500" />
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-500">
                Offres actives
              </p>
              <p className="text-2xl font-bold text-gray-900">
                {stats?.activeJobs}
              </p>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg shadow p-6">
          <div className="flex items-center">
            <div className="flex-shrink-0">
              <DocumentTextIcon className="h-8 w-8 text-green-500" />
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-500">Candidatures</p>
              <p className="text-2xl font-bold text-gray-900">
                {stats?.totalApplications}
              </p>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg shadow p-6">
          <div className="flex items-center">
            <div className="flex-shrink-0">
              <UserGroupIcon className="h-8 w-8 text-indigo-500" />
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-500">Embauches</p>
              <p className="text-2xl font-bold text-gray-900">
                {stats?.hiredCandidates}
              </p>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg shadow p-6">
          <div className="flex items-center">
            <div className="flex-shrink-0">
              <EyeIcon className="h-8 w-8 text-orange-500" />
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-500">Vues offres</p>
              <p className="text-2xl font-bold text-gray-900">
                {stats?.jobViews}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Actions rapides */}
      <div className="bg-white rounded-lg shadow p-6">
        <h2 className="text-lg font-semibold text-gray-900 mb-4">
          Actions rapides
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <button
            className="flex items-center p-4 border-2 border-dashed border-gray-300 rounded-lg hover:border-blue-400 hover:bg-blue-50 transition-colors"
            onClick={() => setOpenCreateJob(true)}
          >
            <PlusIcon className="h-6 w-6 text-blue-500 mr-3" />
            <span className="text-gray-700">Publier une offre</span>
          </button>
          <Link
            to="/manage-applications"
            className="flex items-center p-4 border-2 border-dashed border-gray-300 rounded-lg hover:border-green-400 hover:bg-green-50 transition-colors"
          >
            <DocumentTextIcon className="h-6 w-6 text-green-500 mr-3" />
            <span className="text-gray-700">Gérer les candidatures</span>
          </Link>

          <Link
            to="/talents"
            className="flex items-center p-4 border-2 border-dashed border-gray-300 rounded-lg hover:border-purple-400 hover:bg-purple-50 transition-colors"
          >
            <UserGroupIcon className="h-6 w-6 text-purple-500 mr-3" />
            <span className="text-gray-700">Rechercher des talents</span>
          </Link>
          <Link
            to="/statistics"
            className="flex items-center p-4 border-2 border-dashed border-gray-300 rounded-lg hover:border-orange-400 hover:bg-orange-50 transition-colors"
          >
            <ChartBarIcon className="h-6 w-6 text-orange-500 mr-3" />
            <span className="text-gray-700">Voir les statistiques</span>
          </Link>
        </div>
      </div>

      <Modal open={openCreateJob} onClose={() => setOpenCreateJob(false)}>
        <CreateJob />
      </Modal>
    </div>
  );

  const AdminDashboard = () => (
    <div className="space-y-6">
      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="bg-white rounded-lg shadow p-6">
          <div className="flex items-center">
            <div className="flex-shrink-0">
              <UserGroupIcon className="h-8 w-8 text-blue-500" />
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-500">Utilisateurs</p>
              <p className="text-2xl font-bold text-gray-900">
                {stats?.totalUsers}
              </p>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg shadow p-6">
          <div className="flex items-center">
            <div className="flex-shrink-0">
              <BriefcaseIcon className="h-8 w-8 text-green-500" />
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-500">
                Offres d'emploi
              </p>
              <p className="text-2xl font-bold text-gray-900">
                {stats?.totalJobs}
              </p>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg shadow p-6">
          <div className="flex items-center">
            <div className="flex-shrink-0">
              <DocumentTextIcon className="h-8 w-8 text-purple-500" />
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-500">Candidatures</p>
              <p className="text-2xl font-bold text-gray-900">
                {stats?.totalApplications}
              </p>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg shadow p-6">
          <div className="flex items-center">
            <div className="flex-shrink-0">
              <CheckCircleIcon className="h-8 w-8 text-indigo-500" />
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-500">
                Actifs aujourd'hui
              </p>
              <p className="text-2xl font-bold text-gray-900">
                {stats?.activeUsers}
              </p>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg shadow p-6">
          <div className="flex items-center">
            <div className="flex-shrink-0">
              <TrendingUpIcon className="h-8 w-8 text-orange-500" />
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-500">Croissance</p>
              <p className="text-2xl font-bold text-gray-900">
                +{stats?.monthlyGrowth}%
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Actions d'administration */}
      <div className="bg-white rounded-lg shadow p-6">
        <h2 className="text-lg font-semibold text-gray-900 mb-4">
          Administration
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <button className="flex items-center p-4 border-2 border-dashed border-gray-300 rounded-lg hover:border-blue-400 hover:bg-blue-50 transition-colors">
            <UserGroupIcon className="h-6 w-6 text-blue-500 mr-3" />
            <span className="text-gray-700">Gérer utilisateurs</span>
          </button>
          <button className="flex items-center p-4 border-2 border-dashed border-gray-300 rounded-lg hover:border-green-400 hover:bg-green-50 transition-colors">
            <BriefcaseIcon className="h-6 w-6 text-green-500 mr-3" />
            <span className="text-gray-700">Modérer offres</span>
          </button>
          <button className="flex items-center p-4 border-2 border-dashed border-gray-300 rounded-lg hover:border-purple-400 hover:bg-purple-50 transition-colors">
            <ChartBarIcon className="h-6 w-6 text-purple-500 mr-3" />
            <span className="text-gray-700">Analytics</span>
          </button>
          <button className="flex items-center p-4 border-2 border-dashed border-gray-300 rounded-lg hover:border-red-400 hover:bg-red-50 transition-colors">
            <BellIcon className="h-6 w-6 text-red-500 mr-3" />
            <span className="text-gray-700">Signalements</span>
          </button>
        </div>
      </div>

      {/* Graphique de croissance */}
      <div className="bg-white rounded-lg shadow p-6">
        <h2 className="text-lg font-semibold text-gray-900 mb-4">
          Croissance mensuelle
        </h2>
        <div className="h-64 flex items-end justify-center space-x-2">
          {[65, 70, 80, 85, 90, 95, 100].map((height, index) => (
            <div key={index} className="flex flex-col items-center">
              <div
                className="w-8 bg-blue-500 rounded-t"
                style={{ height: `${height}%` }}
              ></div>
              <span className="text-xs text-gray-500 mt-2">
                {["Jan", "Fév", "Mar", "Avr", "Mai", "Jun", "Jul"][index]}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );

  if (loading) {
    return (
      <div className="container mx-auto px-4 py-8">
        <div className="flex items-center justify-center h-64">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500"></div>
        </div>
      </div>
    );
  }

  return (
    <div className="container mx-auto px-4 py-8">
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900 mb-2">
          Bonjour {user?.profile?.firstName} !
        </h1>
        <div className="flex items-center text-gray-600">
          <span className="capitalize bg-blue-100 text-blue-800 px-3 py-1 rounded-full text-sm font-medium">
            {user?.role}
          </span>
          {user?.profile?.location?.city &&
            user?.profile?.location?.country && (
              <>
                <LocationMarkerIcon className="h-4 w-4 ml-4 mr-1" />
                <span className="text-sm">
                  {user.profile.location.city}, {user.profile.location.country}
                </span>
              </>
            )}
          {/* Affichage du badge pour les candidats */}
          <span className="capitalize  mb-1 px-3 py-1 rounded-full text-sm font-medium">
            {user?.role === "candidate" && (
              <RecommendationBadge badge={user.profile?.recommendationBadge} />
            )}
          </span>
        </div>
      </div>

      {/* Activité récente */}
      <div className="mb-8 bg-white rounded-lg shadow p-6">
        <h2 className="text-lg font-semibold text-gray-900 mb-4 flex items-center">
          <BellIcon className="h-5 w-5 mr-2" />
          Activité récente
        </h2>
        <div className="space-y-3">
          {recentActivity.map((activity, index) => (
            <div
              key={index}
              className="flex items-center p-3 bg-gray-50 rounded-lg"
            >
              <div
                className={`w-2 h-2 rounded-full mr-3 ${
                  activity.status === "pending"
                    ? "bg-yellow-400"
                    : activity.status === "new"
                    ? "bg-green-400"
                    : activity.status === "scheduled"
                    ? "bg-blue-400"
                    : "bg-gray-400"
                }`}
              ></div>
              <div className="flex-1">
                <p className="text-sm text-gray-900">{activity.message}</p>
                <p className="text-xs text-gray-500">Il y a {activity.time}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Dashboard spécifique au rôle */}
      {user?.role === "candidate" && <CandidateDashboard />}
      {user?.role === "client" && <ClientDashboard />}
      {user?.role === "admin" && <AdminDashboard />}
    </div>
  );
};

export default Dashboard;
