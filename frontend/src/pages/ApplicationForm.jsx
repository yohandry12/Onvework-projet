// import React, { useState } from "react";
// import { apiService } from "../services/api";

// const ApplicationForm = ({ jobId, onClose, onSubmitted }) => {
//   const [formData, setFormData] = useState({
//     coverLetter: "",
//     attachments: [],
//   });
//   const [error, setError] = useState("");
//   const [loading, setLoading] = useState(false);

//   const handleChange = (e) => {
//     const { name, value } = e.target;
//     setFormData((prev) => ({ ...prev, [name]: value }));
//   };

//   const handleFileChange = (e) => {
//     setFormData((prev) => ({
//       ...prev,
//       attachments: Array.from(e.target.files),
//     }));
//   };

//   const validateForm = () => {
//     if (formData.coverLetter.length < 50) {
//       setError("Votre lettre de motivation doit faire au moins 50 caractères.");
//       return false;
//     }

//     return true;
//   };

//   const handleSubmit = async (e) => {
//     e.preventDefault();
//     setError("");
//     if (!validateForm()) return;

//     setLoading(true);

//     const payload = {
//       coverLetter: formData.coverLetter,
//       attachments: formData.attachments,
//     };
//     console.log("Données envoyées à l'API :", payload);

//     try {
//       await apiService.applications.create(jobId, payload);
//       onSubmitted();
//     } catch (err) {
//       setError(err.response?.data?.error || "Une erreur est survenue.");
//     } finally {
//       setLoading(false);
//     }
//   };

//   return (
//     <div className="fixed inset-0 bg-black bg-opacity-60 flex items-center justify-center z-50 p-4">
//       <div className="bg-white rounded-lg shadow-2xl w-full max-w-2xl transform transition-all">
//         <form onSubmit={handleSubmit}>
//           <div className="p-6 border-b">
//             <h2 className="text-2xl font-bold text-gray-800">
//               Postuler à la mission
//             </h2>
//             <p className="text-sm text-gray-500 mt-1">
//               Complétez les informations ci-dessous.
//             </p>
//           </div>

//           <div className="p-6 space-y-4 max-h-[60vh] overflow-y-auto">
//             {error && (
//               <div className="bg-red-100 text-red-700 p-3 rounded-md">
//                 {error}
//               </div>
//             )}

//             <div>
//               <label htmlFor="coverLetter" className="block font-semibold mb-1">
//                 Lettre de motivation *
//               </label>
//               <textarea
//                 id="coverLetter"
//                 name="coverLetter"
//                 rows="5"
//                 value={formData.coverLetter}
//                 onChange={handleChange}
//                 className="w-full p-2 border rounded-md"
//                 placeholder="Présentez-vous et expliquez pourquoi vous êtes le candidat idéal..."
//                 required
//               />
//             </div>

//             <div>
//               <label htmlFor="file-upload" className="block font-semibold mb-1">
//                 Pièces jointes (CV, Portfolio...)
//               </label>
//               <input
//                 type="file"
//                 id="file-upload"
//                 name="attachments"
//                 multiple
//                 onChange={handleFileChange}
//                 className="w-full text-sm text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100"
//               />
//             </div>
//           </div>

//           <div className="flex justify-end gap-4 p-6 bg-gray-50 border-t rounded-b-lg">
//             <button
//               type="button"
//               onClick={onClose}
//               className="px-6 py-2 text-gray-700 bg-white border rounded-lg hover:bg-gray-100"
//             >
//               Annuler
//             </button>
//             <button
//               type="submit"
//               disabled={loading}
//               className="px-6 py-2 text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:bg-blue-300"
//             >
//               {loading ? "Envoi en cours..." : "Envoyer ma candidature"}
//             </button>
//           </div>
//         </form>
//       </div>
//     </div>
//   );
// };

// export default ApplicationForm;

import React, { useState } from "react";
import { apiService } from "../services/api";
import { XIcon } from "@heroicons/react/outline"; // Assurez-vous d'importer les icônes

const ApplicationForm = ({ jobId, onClose, onSubmitted }) => {
  const [coverLetter, setCoverLetter] = useState("");
  const [attachments, setAttachments] = useState([]); // <-- On sépare l'état des fichiers
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  // --- LOGIQUE DE GESTION DES FICHIERS CORRIGÉE ---
  const handleFileChange = (e) => {
    // On récupère directement les fichiers
    const selectedFiles = e.target.files ? Array.from(e.target.files) : [];

    // On met à jour l'état dédié aux fichiers
    setAttachments(selectedFiles);

    // Pour le débogage, on logue la variable, pas la fonction de mise à jour
    console.log("Fichiers sélectionnés :", selectedFiles);
  };

  const validateForm = () => {
    if (coverLetter.length < 50) {
      setError("Votre lettre de motivation doit faire au moins 50 caractères.");
      return false;
    }
    setError("");
    return true;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validateForm()) return;

    setLoading(true);

    const payload = {
      coverLetter: coverLetter,
      attachments: attachments, // On utilise l'état séparé
    };

    console.log("Données envoyées à l'API :", payload);

    try {
      await apiService.applications.create(jobId, payload);
      onSubmitted();
    } catch (err) {
      setError(err.response?.data?.error || "Une erreur est survenue.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-60 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg shadow-2xl w-full max-w-2xl transform transition-all">
        <form onSubmit={handleSubmit}>
          <div className="p-6 border-b flex justify-between items-center">
            <h2 className="text-2xl font-bold text-gray-800">
              Postuler à la mission
            </h2>
            <button type="button" onClick={onClose}>
              <XIcon className="h-6 w-6 text-gray-400" />
            </button>
          </div>

          <div className="p-6 space-y-4 max-h-[60vh] overflow-y-auto">
            {error && (
              <div className="bg-red-100 text-red-700 p-3 rounded-md">
                {error}
              </div>
            )}

            <div>
              <label htmlFor="coverLetter" className="block font-semibold mb-1">
                Lettre de motivation *
              </label>
              <textarea
                id="coverLetter"
                name="coverLetter"
                rows="5"
                value={coverLetter}
                onChange={(e) => setCoverLetter(e.target.value)} // On utilise un onChange simple
                className="w-full p-2 border rounded-md"
                placeholder="Présentez-vous et expliquez pourquoi vous êtes le candidat idéal..."
                required
              />
            </div>

            <div>
              <label htmlFor="file-upload" className="block font-semibold mb-1">
                Pièces jointes (CV, Portfolio...)
              </label>
              <input
                type="file"
                id="file-upload"
                name="attachments"
                multiple
                onChange={handleFileChange}
                className="w-full text-sm text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100"
              />
              {attachments.length > 0 && (
                <div className="mt-2 text-sm text-gray-600">
                  <p className="font-semibold">Fichiers sélectionnés:</p>
                  <ul className="list-disc list-inside">
                    {attachments.map((file, index) => (
                      <li key={index}>
                        {file.name} ({(file.size / 1024).toFixed(2)} KB)
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </div>

          <div className="flex justify-end gap-4 p-6 bg-gray-50 border-t rounded-b-lg">
            <button
              type="button"
              onClick={onClose}
              className="px-6 py-2 text-gray-700 bg-white border rounded-lg hover:bg-gray-100"
            >
              Annuler
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-6 py-2 text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:bg-blue-300"
            >
              {loading ? "Envoi en cours..." : "Envoyer ma candidature"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default ApplicationForm;
