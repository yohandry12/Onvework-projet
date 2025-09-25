import axios from "axios";

// URL de base de l'API
const API_BASE_URL =
  import.meta.env.VITE_API_URL || "http://localhost:3000/api";

// Création de l'instance Axios
const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 10000,
  headers: {
    "Content-Type": "application/json",
  },
});

// Intercepteur de requête pour ajouter le token d'authentification
apiClient.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem("overwork_token");
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Intercepteur de réponse pour gérer les erreurs globalement
apiClient.interceptors.response.use(
  (response) => {
    // Retourner directement les données si la requête est réussie
    return response.data;
  },
  (error) => {
    // Gestion des erreurs communes
    if (error.response?.status === 401) {
      // Token expiré ou invalide
      localStorage.removeItem("overwork_token");
      window.location.href = "/login";
    }

    if (error.response?.status === 403) {
      // Accès refusé
      console.error("Accès refusé:", error.response.data);
    }

    if (error.response?.status >= 500) {
      // Erreur serveur
      console.error("Erreur serveur:", error.response.data);
    }

    return Promise.reject(error);
  }
);

// Service API avec méthodes utilitaires
export const apiService = {
  // Méthodes HTTP de base
  get: (url, config = {}) => apiClient.get(url, config),
  post: (url, data = {}, config = {}) => apiClient.post(url, data, config),
  put: (url, data = {}, config = {}) => apiClient.put(url, data, config),
  patch: (url, data = {}, config = {}) => apiClient.patch(url, data, config),
  delete: (url, config = {}) => apiClient.delete(url, config),

  // Méthodes pour gérer l'authentification
  setAuthToken: (token) => {
    if (token) {
      apiClient.defaults.headers.Authorization = `Bearer ${token}`;
      localStorage.setItem("overwork_token", token);
    }
  },

  clearAuthToken: () => {
    delete apiClient.defaults.headers.Authorization;
    localStorage.removeItem("overwork_token");
  },

  // Upload de fichiers
  uploadFiles: (files, config = {}) => {
    const formData = new FormData();

    if (Array.isArray(files)) {
      files.forEach((file) => {
        formData.append("files", file);
      });
    } else {
      formData.append("files", files);
    }

    return apiClient.post("/upload", formData, {
      ...config,
      headers: {
        ...config.headers,
        "Content-Type": "multipart/form-data",
      },
    });
  },

  // API d'authentification
  auth: {
    register: (userData) => apiClient.post("/auth/register", userData),
    login: (email, password) =>
      apiClient.post("/auth/login", { email, password }),
    logout: () => apiClient.post("/auth/logout"),
    me: () => apiClient.get("/auth/me"),
    updateProfile: (updates) => apiClient.put("/auth/profile", updates),
    changePassword: (currentPassword, newPassword) =>
      apiClient.post("/auth/change-password", { currentPassword, newPassword }),
  },

  // API des emplois
  jobs: {
    getAll: (filters = {}) => {
      const params = new URLSearchParams(filters).toString();
      return apiClient.get(`/jobs${params ? `?${params}` : ""}`);
    },
    getMyJobs: () => apiClient.get("/jobs/my-jobs"),
    getById: (id) => apiClient.get(`/jobs/${id}`),
    create: (jobData) => apiClient.post("/jobs", jobData),
    update: (id, updates) => apiClient.put(`/jobs/${id}`, updates),
    delete: (id) => apiClient.delete(`/jobs/${id}`),
    search: (query, filters = {}) => {
      const params = new URLSearchParams({
        search: query,
        ...filters,
      }).toString();
      return apiClient.get(`/jobs/search?${params}`);
    },
  },

  // API des candidatures
  applications: {
    create: (jobId, applicationData) => {
      // FormData est la meilleure façon d'envoyer des données complexes, y compris des fichiers.
      const formData = new FormData();

      // On ajoute chaque champ au FormData
      Object.keys(applicationData).forEach((key) => {
        const value = applicationData[key];

        if (key === "attachments" && value.length > 0) {
          // Pour les fichiers, on les ajoute un par un
          for (let i = 0; i < value.length; i++) {
            formData.append("attachments", value[i]);
          }
        } else if (typeof value === "object" && value !== null) {
          // Si une valeur est un objet (comme 'availability'), on la transforme en chaîne JSON
          formData.append(key, JSON.stringify(value));
        } else {
          // Pour les autres champs, on les ajoute directement
          formData.append(key, value);
        }
      });

      // On envoie la requête avec le bon Content-Type que axios mettra automatiquement grâce à FormData
      return apiClient.post(`/jobs/${jobId}/apply`, formData, {
        headers: {
          "Content-Type": "multipart/form-data",
        },
      });
    },

    getByUser: (filters = {}) => {
      const params = new URLSearchParams(filters).toString();
      return apiClient.get(`/applications/my${params ? `?${params}` : ""}`);
    },
    updateStatus: (id, status, notes = "") =>
      apiClient.put(`/applications/${id}/status`, { status, notes }),
    withdraw: (id, reason = "") =>
      apiClient.post(`/applications/${id}/withdraw`, { reason }),
  },

  // API des utilisateurs
  users: {
    // On passe maintenant les paramètres de pagination
    search: (query, role = null, page = 1, limit = 12) => {
      const params = new URLSearchParams({ query, page, limit });
      if (role) params.append("role", role);
      // La réponse sera maintenant un objet { users: [...], pagination: {...} }
      return apiClient.get(`/users/search?${params.toString()}`);
    },
    getProfile: (id) => apiClient.get(`/users/${id}/profile`),
  },

  // API des notifications
  notifications: {
    getAll: () => apiClient.get("/notifications"),
    markAsRead: (ids) => apiClient.put("/notifications/read", { ids }),
    markAllAsRead: () => apiClient.put("/notifications/read-all"),
  },

  // API du dashboard
  dashboard: {
    getStats: () => apiClient.get("/dashboard/stats"),
  },

  // files: {
  //   /**
  //    * Crée une URL de téléchargement pour un fichier stocké sur Cloudinary.
  //    * @param {string} cloudinaryUrl - L'URL directe du fichier sur Cloudinary.
  //    * @returns {string | null} L'URL de téléchargement, ou null si l'URL d'entrée est invalide.
  //    */
  //   getDownloadUrl: (cloudinaryUrl) => {
  //     // Validation robuste : on s'assure que c'est une chaîne de caractères non vide
  //     // et qu'elle contient bien la structure d'une URL Cloudinary.
  //     if (
  //       typeof cloudinaryUrl !== "string" ||
  //       !cloudinaryUrl.includes("/upload/")
  //     ) {
  //       console.warn("getDownloadUrl a reçu une URL invalide:", cloudinaryUrl);
  //       return null; // On retourne null pour indiquer clairement un échec
  //     }

  //     // On insère le flag 'fl_attachment' pour forcer le téléchargement
  //     const parts = cloudinaryUrl.split("/upload/");
  //     return `${parts[0]}/upload/fl_attachment/${parts[1]}`;
  //   },
  // },
};

// Export de l'instance Axios pour utilisation directe si nécessaire
export { apiClient };

export default apiService;
