// AuthContext.jsx
import React, {
  createContext,
  useState,
  useContext,
  useEffect,
  useMemo,
  useCallback,
  useRef,
} from "react";
import { useNavigate } from "react-router-dom";
import { apiService } from "../services/api";

const AuthContext = createContext(null);

export const useAuth = () => useContext(AuthContext);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  // Utiliser une ref pour accéder à user sans dépendre de lui
  const userRef = useRef(user);

  useEffect(() => {
    userRef.current = user;
  }, [user]);

  // logout ne dépend plus de user directement
  const logout = useCallback(() => {
    const userRole = userRef.current?.role;
    apiService.clearAuthToken();
    setUser(null);
    if (userRole === "admin") {
      navigate("/admin/login");
    } else {
      navigate("/login");
    }
  }, [navigate]); // Seulement navigate

  const login = useCallback(
    (userData, token) => {
      apiService.setAuthToken(token);
      setUser(userData);
      if (userData.role === "admin") {
        navigate("/admin/dashboard");
      } else {
        navigate("/dashboard");
      }
    },
    [navigate]
  );

  // Séparer la vérification initiale
  useEffect(() => {
    const verifyUser = async () => {
      const token = localStorage.getItem("overwork_token");
      if (token) {
        apiService.setAuthToken(token);
        try {
          const response = await apiService.auth.me();
          if (response.success) {
            setUser(response.user);
          } else {
            apiService.clearAuthToken();
            setUser(null);
          }
        } catch (error) {
          console.error("Session invalide ou expirée.", error);
          apiService.clearAuthToken();
          setUser(null);
        }
      }
      setLoading(false);
    };
    verifyUser();
  }, []); // Vide - s'exécute une seule fois

  const refreshUser = useCallback(async () => {
    try {
      const response = await apiService.auth.me();
      if (response.success) {
        setUser(response.user);
      }
    } catch (error) {
      console.error("Erreur refresh user:", error);
    }
  }, []);

  const value = useMemo(
    () => ({
      user,
      loading,
      isAuthenticated: !!user,
      login,
      logout,
      refreshUser,
    }),
    [user, loading, login, refreshUser, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};
