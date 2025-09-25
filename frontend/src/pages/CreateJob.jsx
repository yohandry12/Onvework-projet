import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { apiService } from "../services/api";

const categories = [
  "development",
  "design",
  "marketing",
  "writing",
  "consulting",
  "data",
  "mobile",
  "video",
  "translation",
  "other",
];
const types = ["freelance", "contrat", "à temps partiel", "temps plein"];
const currencies = ["EUR", "USD", "FCFA"];
const locationTypes = ["distanciel/télétravail", "présentiel", "hybride"];
const experienceLevels = ["junior", "intermediate", "senior", "expert"];
const educationLevels = ["none", "high-school", "bachelor", "master", "phd"];

const CreateJob = () => {
  const [form, setForm] = useState({
    title: "",
    description: "",
    category: "development",
    type: "freelance",
    budgetMin: "",
    budgetMax: "",
    budgetCurrency: "FCFA",
    locationType: "distanciel/télétravail",
    locationCity: "",
    locationCountry: "",
    skills: "",
    experience: "intermediate",
    education: "none",
    languages: "",
    deadline: "",
    startDate: "",
    duration: "",
    featured: false,
    tags: "",
    isUrgent: false,
  });
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setForm({
      ...form,
      [name]: type === "checkbox" ? checked : value,
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSuccess("");
    if (form.title.length < 10 || form.description.length < 50) {
      setError("Le titre (min 10) et la description (min 50) sont requis.");
      return;
    }
    setLoading(true);

    const jobData = {
      title: form.title,
      description: form.description,
      category: form.category,
      type: form.type,
      budget: {
        min: Number(form.budgetMin),
        max: Number(form.budgetMax),
        currency: form.budgetCurrency,
      },
      location: {
        type: form.locationType,
        city: form.locationCity,
        country: form.locationCountry,
      },
      // L'objet 'requirements' est maintenant complet
      requirements: {
        skills: form.skills ? form.skills.split(",").map((s) => s.trim()) : [],
        experience: form.experience,
        education: form.education,
        languages: form.languages
          ? form.languages.split(",").map((l) => l.trim())
          : [],
      },
      deadline: form.deadline || undefined,
      startDate: form.startDate || undefined,
      duration: form.duration,
      featured: form.featured,
      tags: form.tags ? form.tags.split(",").map((t) => t.trim()) : [],
      isUrgent: form.isUrgent,
    };

    try {
      await apiService.jobs.create(jobData);
      setSuccess("Mission publiée avec succès ! Redirection...");
      setTimeout(() => {
        navigate("/jobs");
      }, 1500);
    } catch (err) {
      const errorMsg =
        err.response?.data?.error || "Erreur lors de la publication.";
      setError(errorMsg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="max-w-2xl w-full mx-auto p-4 md:p-8 bg-white rounded-xl shadow-lg mt-4 md:mt-8 overflow-y-auto"
      style={{ maxHeight: "80vh" }}
    >
      <h2 className="text-2xl font-bold mb-4 md:mb-6 text-indigo-700">
        Publier une offre
      </h2>
      {error && <div className="text-red-600 mb-4">{error}</div>}
      {success && <div className="text-green-600 mb-4">{success}</div>}
      <form className="space-y-4" onSubmit={handleSubmit}>
        <div>
          <label className="block font-medium mb-1">Titre *</label>
          <input
            name="title"
            value={form.title}
            onChange={handleChange}
            required
            className="input input-bordered w-full"
            placeholder="Titre de la mission"
          />
        </div>
        <div>
          <label className="block font-medium mb-1">Description *</label>
          <textarea
            name="description"
            value={form.description}
            onChange={handleChange}
            required
            className="input input-bordered w-full bg-gray-50"
            rows={3}
            placeholder="Décrivez la mission"
          />
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
          <div>
            <label className="block font-medium mb-1">Catégorie *</label>
            <select
              name="category"
              value={form.category}
              onChange={handleChange}
              required
              className="input input-bordered w-full"
            >
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block font-medium mb-1">Type de contrat *</label>
            <select
              name="type"
              value={form.type}
              onChange={handleChange}
              required
              className="input input-bordered w-full"
            >
              {types.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
          <div>
            <label className="block font-medium mb-1">Budget min *</label>
            <input
              name="budgetMin"
              type="number"
              min="1"
              value={form.budgetMin}
              onChange={handleChange}
              required
              className="input input-bordered w-full"
            />
          </div>
          <div>
            <label className="block font-medium mb-1">Budget max *</label>
            <input
              name="budgetMax"
              type="number"
              min="1"
              value={form.budgetMax}
              onChange={handleChange}
              required
              className="input input-bordered w-full"
            />
          </div>
          <div>
            <label className="block font-medium mb-1">Devise</label>
            <select
              name="budgetCurrency"
              value={form.budgetCurrency}
              onChange={handleChange}
              className="input input-bordered w-full"
            >
              {currencies.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* ### NOUVEAU : Section pour les prérequis ### */}
        <div className="p-4 border rounded-lg bg-gray-50 space-y-4">
          <h3 className="font-semibold text-gray-700">
            Prérequis pour les candidats
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block font-medium mb-1">Expérience</label>
              <select
                name="experience"
                value={form.experience}
                onChange={handleChange}
                className="select select-bordered w-full capitalize"
              >
                {experienceLevels.map((lvl) => (
                  <option key={lvl} value={lvl} className="capitalize">
                    {lvl}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-medium mb-1">Niveau d'études</label>
              <select
                name="education"
                value={form.education}
                onChange={handleChange}
                className="select select-bordered w-full capitalize"
              >
                {educationLevels.map((lvl) => (
                  <option key={lvl} value={lvl} className="capitalize">
                    {lvl}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-medium mb-1">Langues</label>
              <input
                name="languages"
                value={form.languages}
                onChange={handleChange}
                className="input input-bordered w-full"
                placeholder="ex: Français, Anglais"
              />
              <p className="text-xs text-gray-500 mt-1">
                Séparées par une virgule.
              </p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
          <div>
            <label className="block font-medium mb-1">
              Type de localisation
            </label>
            <select
              name="locationType"
              value={form.locationType}
              onChange={handleChange}
              className="input input-bordered w-full"
            >
              {locationTypes.map((l) => (
                <option key={l} value={l}>
                  {l}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block font-medium mb-1">Ville</label>
            <input
              name="locationCity"
              value={form.locationCity}
              onChange={handleChange}
              className="input input-bordered w-full"
            />
          </div>
          <div>
            <label className="block font-medium mb-1">Pays</label>
            <input
              name="locationCountry"
              value={form.locationCountry}
              onChange={handleChange}
              className="input input-bordered w-full"
            />
          </div>
        </div>
        <div>
          <label className="block font-medium mb-1">Compétences requises</label>
          <input
            name="skills"
            value={form.skills}
            onChange={handleChange}
            className="input input-bordered w-full"
            placeholder="ex: react, nodejs, gestion de projet"
          />
          <p className="text-xs text-gray-500 mt-1">
            Séparées par une virgule.
          </p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
          <div>
            <label className="block font-medium mb-1">Date limite</label>
            <input
              name="deadline"
              type="date"
              value={form.deadline}
              onChange={handleChange}
              className="input input-bordered w-full"
            />
          </div>
          <div>
            <label className="block font-medium mb-1">Date de début</label>
            <input
              name="startDate"
              type="date"
              value={form.startDate}
              onChange={handleChange}
              className="input input-bordered w-full"
            />
          </div>
        </div>
        <div>
          <label className="block font-medium mb-1">Durée</label>
          <input
            name="duration"
            value={form.duration}
            onChange={handleChange}
            className="input input-bordered w-full"
            placeholder="ex: 1 mois, 3 mois"
          />
        </div>
        <div>
          <label className="block font-medium mb-1">
            Tags (séparés par des virgules)
          </label>
          <input
            name="tags"
            value={form.tags}
            onChange={handleChange}
            className="input input-bordered w-full"
            placeholder="ex: urgent, remote, junior"
          />
        </div>
        <div className="flex flex-col md:flex-row items-center gap-2 md:gap-4">
          <label className="flex items-center">
            <input
              name="featured"
              type="checkbox"
              checked={form.featured}
              onChange={handleChange}
              className="mr-2"
            />
            Offre en vedette
          </label>
          <label className="flex items-center">
            <input
              name="isUrgent"
              type="checkbox"
              checked={form.isUrgent}
              onChange={handleChange}
              className="mr-2"
            />
            Urgent
          </label>
        </div>
        <div className="pt-2 md:pt-4">
          <button
            type="submit"
            disabled={loading}
            className="btn btn-primary w-full py-3 text-lg font-semibold shadow-lg hover:shadow-xl transition-all duration-200"
          >
            {loading ? "Publication..." : "Publier la mission"}
          </button>
        </div>
      </form>
    </div>
  );
};

export default CreateJob;
