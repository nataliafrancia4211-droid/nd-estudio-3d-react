import { createContext, useContext, useEffect, useMemo, useState } from "react";
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
} from "firebase/auth";
import { auth } from "../../config/firebase";

const AuthContext = createContext(null);

const AUTH_ERROR_MESSAGES = {
  "auth/email-already-in-use": "Ese correo ya está registrado. Probá iniciar sesión.",
  "auth/invalid-credential": "Correo o contraseña incorrectos.",
  "auth/weak-password": "La contraseña debe tener al menos 6 caracteres.",
  "auth/network-request-failed": "Error de red al conectar con Firebase Auth.",
};

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authError, setAuthError] = useState("");

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthLoading(false);
    });
    return () => unsubscribe();
  }, []);

  const register = async (email, password) => {
    setAuthError("");
    try {
      const credential = await createUserWithEmailAndPassword(auth, email, password);
      return credential.user;
    } catch (error) {
      const message = AUTH_ERROR_MESSAGES[error.code] || "No se pudo completar el registro.";
      setAuthError(message);
      throw new Error(message);
    }
  };

  const login = async (email, password) => {
    setAuthError("");
    try {
      const credential = await signInWithEmailAndPassword(auth, email, password);
      return credential.user;
    } catch (error) {
      const message = AUTH_ERROR_MESSAGES[error.code] || "No se pudo iniciar sesión.";
      setAuthError(message);
      throw new Error(message);
    }
  };

  const logout = async () => {
    setAuthError("");
    await signOut(auth);
  };

  const value = useMemo(
    () => ({
      user,
      authLoading,
      authError,
      clearAuthError: () => setAuthError(""),
      register,
      login,
      logout,
    }),
    [user, authLoading, authError]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth debe usarse dentro de AuthProvider");
  return context;
}
