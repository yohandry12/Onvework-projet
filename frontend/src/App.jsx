import React from "react";
import {
  BrowserRouter as Router,
  Routes,
  Route,
  Navigate,
  Outlet,
} from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "react-hot-toast";

// Contexts
import { AuthProvider, useAuth } from "./contexts/AuthContext";
import { SocketProvider } from "./contexts/SocketContext";

// Pages
import Home from "./pages/Home";
import Login from "./pages/Login";
import Register from "./pages/Register";
import Dashboard from "./pages/Dashboard";
import Jobs from "./pages/Jobs";
import JobDetail from "./pages/JobDetail";
import ManageApplications from "./pages/ManageApplications";
import ProfilePage from "./pages/Profile";
import OnboardingCandidate from "./pages/OnboardingCandidate";
import MyApplications from "./pages/myapplicationsforcandidate";
import AllTalents from "./pages/AllTalents";
import CreateJob from "./pages/CreateJob";
import JobHistory from "./pages/JobHistory";
// Layouts et Composants
import Header from "./components/Layout/Header";
import Footer from "./components/Layout/Footer";
import LoadingSpinner from "./components/UI/LoadingSpinner";

// --- Le nouveau `ProtectedRoute` ---
// Ce composant est maintenant simple, il fait confiance au 'wrapper' qui l'utilise.
const ProtectedRoute = ({ allowedRoles }) => {
  const { user } = useAuth(); // Plus besoin de `loading` ici

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return <Navigate to="/unauthorized" replace />; // Une page d'accès refusé
  }

  return <Outlet />; // Affiche les routes enfants
};

// --- Un layout pour les pages publiques ---
const PublicLayout = () => (
  <>
    <Header />
    <main className="flex-grow">
      <Outlet />
    </main>
    <Footer />
  </>
);

// Composant des routes simplifié
function AppRoutes() {
  const { user, loading } = useAuth();

  // On garde ce spinner initial, c'est la MEILLEURE pratique.
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <LoadingSpinner size="large" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      <Routes>
        {/* Routes Publiques avec Layout */}
        <Route element={<PublicLayout />}>
          <Route path="/" element={<Home />} />
        </Route>

        {/* Routes d'authentification (si déjà connecté, redirige) */}
        <Route
          path="/login"
          element={user ? <Navigate to="/dashboard" replace /> : <Login />}
        />
        <Route
          path="/register"
          element={user ? <Navigate to="/dashboard" replace /> : <Register />}
        />

        {/* Routes Protégées avec Layout */}
        <Route element={<ProtectedRoute />}>
          <Route element={<PublicLayout />}>
            <Route path="/dashboard" element={<Dashboard />} />
            <Route
              path="/manage-applications"
              element={<ManageApplications />}
            />
            <Route path="/profile" element={<ProfilePage />} />
            <Route
              path="/onboarding/candidate"
              element={<OnboardingCandidate />}
            />

            <Route path="/my-applications" element={<MyApplications />} />

            <Route path="/jobs" element={<Jobs />} />
            <Route path="/jobs/:id" element={<JobDetail />} />
            <Route path="/talents" element={<AllTalents />} />
            <Route path="/jobs/create" element={<CreateJob />} />
            <Route path="/client/job-history" element={<JobHistory />} />
          </Route>
        </Route>

        {/* Page d'accès refusé */}
        <Route path="/unauthorized" element={<h1>Accès Refusé</h1>} />
        {/* Page 404 */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </div>
  );
}

// Composant App principal
function App() {
  const queryClient = new QueryClient(); // Créez-le ici
  return (
    <QueryClientProvider client={queryClient}>
      <Router>
        <AuthProvider>
          <SocketProvider>
            {/* Le `div` contenant le layout a été déplacé dans AppRoutes */}
            <AppRoutes />
            {/* Le `Toaster` peut être mis ici pour être au plus haut niveau */}
            <Toaster position="top-right" />
          </SocketProvider>
        </AuthProvider>
      </Router>
    </QueryClientProvider>
  );
}

export default App;
