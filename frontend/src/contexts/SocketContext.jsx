// SocketContext.jsx
import React, {
  createContext,
  useContext,
  useEffect,
  useState,
  useRef,
} from "react";
import io from "socket.io-client";
import { useAuth } from "./AuthContext";

const SocketContext = createContext(null);

export const useSocket = () => useContext(SocketContext);

export const SocketProvider = ({ children }) => {
  const [socket, setSocket] = useState(null);
  const { user, isAuthenticated } = useAuth();
  const socketRef = useRef(null);

  useEffect(() => {
    if (isAuthenticated && user?._id) {
      // Ne se connecter que si on n'est pas déjà connecté
      if (socketRef.current?.connected) {
        console.log("Socket déjà connecté, skip");
        return;
      }

      console.log("🔌 Initialisation socket pour user:", user._id);

      const newSocket = io(
        import.meta.env.VITE_API_URL || "http://localhost:3000",
        {
          autoConnect: true,
          reconnection: true,
          reconnectionDelay: 1000,
          reconnectionAttempts: 5,
        }
      );

      socketRef.current = newSocket;
      setSocket(newSocket);

      newSocket.on("connect", () => {
        console.log(
          "📡 Connecté au serveur Socket.IO avec l'ID:",
          newSocket.id
        );
        newSocket.emit("join-user-room", user._id);
      });

      newSocket.on("disconnect", (reason) => {
        console.log("📡 Déconnecté du serveur Socket.IO:", reason);
      });

      return () => {
        console.log("🧹 Nettoyage du socket...");
        newSocket.disconnect();
        socketRef.current = null;
        setSocket(null);
      };
    } else {
      // Si l'utilisateur se déconnecte
      if (socketRef.current) {
        console.log("🔌 Déconnexion socket (logout)");
        socketRef.current.disconnect();
        socketRef.current = null;
        setSocket(null);
      }
    }
  }, [isAuthenticated, user?._id]); // Seulement user._id, pas tout l'objet user

  return (
    <SocketContext.Provider value={{ socket }}>
      {children}
    </SocketContext.Provider>
  );
};
