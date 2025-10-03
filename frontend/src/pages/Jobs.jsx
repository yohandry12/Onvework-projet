import React, { useEffect, useState, useCallback } from "react";
import { Link } from "react-router-dom";
import { apiService } from "../services/api";
import { useDebounce } from "../hooks/useDebounce";
import ApplicationForm from "../pages/ApplicationForm";
import {
  SearchIcon,
  LocationMarkerIcon,
  BriefcaseIcon,
  RefreshIcon,
} from "@heroicons/react/outline";

// --- COMPOSANTS DE L'INTERFACE ---

const JobCard = ({ job, onApply }) => {
  const isCompleted = job.status === "filled";
  const isRepublished = !!job.clonedFrom;

  return (
    <div
      className={`bg-white p-6 rounded-lg border transition-colors duration-300 ${
        isCompleted
          ? "border-gray-200 bg-gray-50"
          : "border-gray-200 hover:border-blue-500"
      }`}
    >
      <div className="flex justify-between items-start">
        <div>
          <p className="text-xs text-gray-500 mb-1">
            {job.requirements?.experience || "Any Level"}
          </p>
          <div className="flex items-center gap-2">
            <h3
              className={`text-lg font-semibold ${
                isCompleted
                  ? "text-gray-600"
                  : "text-gray-800 hover:text-blue-600 cursor-pointer"
              }`}
            >
              <Link to={`/jobs/${job._id}`}>{job.title}</Link>
            </h3>

            {/* --- AJOUTER LE BADGE ICI --- */}
            {isRepublished && (
              <span className="flex items-center bg-purple-100 text-purple-800 text-xs font-medium px-2.5 py-1 rounded-full">
                <RefreshIcon className="w-4 h-4 mr-1" />
                Republiée
              </span>
            )}

            {/* BADGE "TERMINÉE" */}
            {isCompleted && (
              <span className="bg-green-100 text-green-800 text-xs font-medium px-2.5 py-1 rounded-full">
                Terminée
              </span>
            )}
          </div>
        </div>
        <span className="text-xs text-gray-400">
          {new Date(job.createdAt).toLocaleDateString()}
        </span>
      </div>
      <p
        className={`text-sm my-4 line-clamp-2 ${
          isCompleted ? "text-gray-500" : "text-gray-600"
        }`}
      >
        {job.description}
      </p>
      <div className="flex flex-wrap gap-2 mb-4">
        {job.requirements?.skills?.slice(0, 5).map((skill) => (
          <span
            key={skill}
            className="bg-gray-100 text-gray-700 text-xs font-medium px-2.5 py-1 rounded-md"
          >
            {skill}
          </span>
        ))}
      </div>
      <div className="flex justify-between items-center border-t pt-4">
        <div className="flex items-center gap-4">
          <p
            className={`text-lg font-bold ${
              isCompleted ? "text-gray-500" : "text-blue-600"
            }`}
          >
            {`${job.budget?.min || ""} - ${job.budget?.max || "N/A"} ${
              job.budget?.currency || ""
            }`}
          </p>
          <p className="text-sm text-gray-500">
            {job.applicationCount || 0} Candidature(s)
          </p>
        </div>
        {/* BOUTON "POSTULER" DÉSACTIVÉ */}
        <button
          onClick={() => onApply(job)}
          disabled={isCompleted}
          className="font-semibold px-6 py-2 rounded-lg transition-colors disabled:bg-gray-300 disabled:cursor-not-allowed bg-gray-800 text-white hover:bg-gray-900"
        >
          {isCompleted ? "Mission terminée" : "Postuler"}
        </button>
      </div>
    </div>
  );
};

// ### MODIFIÉ : Le filtre de catégorie est maintenant un <select> ###
const FilterSidebar = ({ onFilterChange, categories }) => {
  const [filters, setFilters] = useState({
    category: "", // Devient une chaîne de caractères vide
    experienceLevel: [],
    minBudget: "",
    maxBudget: "",
  });

  const handleCheckboxChange = (group, value) => {
    setFilters((prev) => ({
      ...prev,
      [group]: prev[group].includes(value)
        ? prev[group].filter((item) => item !== value)
        : [...prev[group], value],
    }));
  };

  const handleSelectChange = (e) => {
    setFilters((prev) => ({ ...prev, category: e.target.value }));
  };

  const debouncedMinBudget = useDebounce(filters.minBudget, 500);
  const debouncedMaxBudget = useDebounce(filters.maxBudget, 500);

  useEffect(() => {
    const apiFilters = {
      category: filters.category,
      experienceLevel: filters.experienceLevel.join(","),
      minBudget: debouncedMinBudget,
      maxBudget: debouncedMaxBudget,
    };
    onFilterChange(apiFilters);
  }, [
    filters.category,
    filters.experienceLevel,
    debouncedMinBudget,
    debouncedMaxBudget,
    onFilterChange,
  ]);

  const resetFilters = () => {
    setFilters({
      category: "",
      experienceLevel: [],
      minBudget: "",
      maxBudget: "",
    });
  };

  return (
    <aside className="w-full lg:w-1/4 lg:pr-8">
      <div className="bg-white p-6 rounded-lg border border-gray-200">
        <div className="flex justify-between items-center mb-4 pb-4 border-b">
          <h3 className="font-bold text-lg">Filtres</h3>
          <button
            onClick={resetFilters}
            className="text-sm text-gray-500 hover:text-blue-600"
          >
            Réinitialiser
          </button>
        </div>

        <div className="mb-6">
          <h4 className="font-semibold mb-3">Catégorie</h4>
          {/* Le select remplace les cases à cocher */}
          <select
            value={filters.category}
            onChange={handleSelectChange}
            className="w-full p-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="">Toutes les catégories</option>
            {categories.map((cat) => (
              <option key={cat.value} value={cat.value}>
                {cat.label}
              </option>
            ))}
          </select>
        </div>

        <div className="mb-6">
          <h4 className="font-semibold mb-3">Niveau d'expérience</h4>
          <div className="space-y-2">
            {["junior", "intermediate", "senior", "expert"].map((level) => (
              <label key={level} className="flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  checked={filters.experienceLevel.includes(level)}
                  onChange={() =>
                    handleCheckboxChange("experienceLevel", level)
                  }
                  className="h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                />
                <span className="ml-2 text-sm text-gray-600 capitalize">
                  {level}
                </span>
              </label>
            ))}
          </div>
        </div>

        <div>
          <h4 className="font-semibold mb-3">Plage de budget</h4>
          <div className="flex gap-2 items-center">
            <input
              type="number"
              placeholder="Min"
              value={filters.minBudget}
              onChange={(e) =>
                setFilters((f) => ({ ...f, minBudget: e.target.value }))
              }
              className="w-full p-2 border rounded-md text-sm"
            />
            <span>-</span>
            <input
              type="number"
              placeholder="Max"
              value={filters.maxBudget}
              onChange={(e) =>
                setFilters((f) => ({ ...f, maxBudget: e.target.value }))
              }
              className="w-full p-2 border rounded-md text-sm"
            />
          </div>
        </div>
      </div>
    </aside>
  );
};

// --- COMPOSANT PRINCIPAL DE LA PAGE ---
const Jobs = () => {
  const [jobs, setJobs] = useState([]);
  const [totalResults, setTotalResults] = useState(0);
  const [filters, setFilters] = useState({});
  const [searchTerm, setSearchTerm] = useState("");
  const debouncedSearchTerm = useDebounce(searchTerm, 500);

  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [activeJobToApply, setActiveJobToApply] = useState(null);

  // ### MODIFIÉ : Correspond aux valeurs de votre schéma Job.js ###
  const jobCategories = [
    { label: "Développement", value: "development" },
    { label: "Design", value: "design" },
    { label: "Marketing", value: "marketing" },
    { label: "Rédaction", value: "writing" },
    { label: "Consulting", value: "consulting" },
    { label: "Données", value: "data" },
    { label: "Mobile", value: "mobile" },
    { label: "Vidéo", value: "video" },
    { label: "Traduction", value: "translation" },
    { label: "Autre", value: "other" },
  ];

  const fetchJobs = useCallback(
    async (currentFilters, currentPage, isNewSearch) => {
      if (isNewSearch) setLoading(true);

      setError("");
      try {
        const allFilters = {
          ...currentFilters,
          search: debouncedSearchTerm,
          page: currentPage,
          limit: 10,
        };
        Object.keys(allFilters).forEach((key) => {
          if (!allFilters[key]) delete allFilters[key];
        });

        const response = await apiService.jobs.getAll(allFilters);

        setJobs((prev) =>
          isNewSearch ? response.jobs : [...prev, ...response.jobs]
        );
        setTotalResults(response.totalResults);
        setHasMore(response.jobs.length === 10);
      } catch (err) {
        setError("Erreur lors du chargement des offres.");
      } finally {
        if (isNewSearch) setLoading(false);
      }
    },
    [debouncedSearchTerm]
  );

  useEffect(() => {
    setPage(1);
    fetchJobs(filters, 1, true);
  }, [filters, debouncedSearchTerm, fetchJobs]);

  useEffect(() => {
    if (page > 1) {
      fetchJobs(filters, page, false);
    }
  }, [page]);

  return (
    <div className="bg-gray-50 min-h-screen">
      <header className="bg-white border-b py-6">
        <div className="max-w-7xl mx-auto px-4">
          <h1 className="text-2xl font-bold">
            Trouvez des millions de projets ici !
          </h1>
          <p className="text-sm text-gray-500">
            Explorez nos nouvelles opportunités de projet...
          </p>
          <div className="mt-4 flex gap-2">
            <div className="relative flex-grow">
              <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-400" />
              <input
                type="text"
                placeholder="Rechercher des missions..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-10 pr-4 py-2 border rounded-md focus:outline-none 
                 focus:ring-1 
                 focus:ring-blue-500
                 focus:border-blue-500"
              />
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 py-8">
        <div className="lg:flex">
          <FilterSidebar
            onFilterChange={setFilters}
            categories={jobCategories}
          />

          <div className="w-full mt-8 lg:mt-0">
            <h2 className="text-lg font-semibold mb-4">
              Résultats affichés ({loading ? "..." : totalResults})
            </h2>

            {loading && jobs.length === 0 ? (
              <p className="text-center py-4">Chargement...</p>
            ) : error ? (
              <p className="text-red-500">{error}</p>
            ) : jobs.length === 0 ? (
              <div className="text-center py-20 text-gray-600 bg-white rounded-lg">
                <BriefcaseIcon className="mx-auto h-12 w-12 text-gray-400" />
                <h3 className="mt-2 text-lg font-medium">
                  Aucune mission trouvée
                </h3>
                <p className="mt-1 text-sm text-gray-500">
                  Essayez d'ajuster vos filtres de recherche.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {jobs.map((job) => (
                  <JobCard
                    key={job._id}
                    job={job}
                    onApply={setActiveJobToApply}
                  />
                ))}
              </div>
            )}

            {hasMore && !loading && (
              <div className="text-center mt-8">
                <button
                  onClick={() => setPage((p) => p + 1)}
                  className="bg-gray-200 text-gray-700 font-semibold px-6 py-2 rounded-lg"
                >
                  Charger plus
                </button>
              </div>
            )}
          </div>
        </div>
      </main>

      {activeJobToApply && (
        <ApplicationForm
          jobId={activeJobToApply._id}
          client={activeJobToApply.client}
          onClose={() => setActiveJobToApply(null)}
          onSubmitted={() => {
            alert("Candidature envoyée avec succès !");
            setActiveJobToApply(null);
          }}
        />
      )}
    </div>
  );
};

export default Jobs;
