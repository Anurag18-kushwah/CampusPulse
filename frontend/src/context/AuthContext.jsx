import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { Amplify } from "aws-amplify";
import {
  confirmResetPassword,
  confirmSignIn,
  fetchAuthSession,
  getCurrentUser,
  resetPassword,
  signIn,
  signOut,
  updatePassword,
} from "aws-amplify/auth";
import { appConfig, isCognitoConfigured } from "../config/env";

if (isCognitoConfigured) {
  Amplify.configure({
    Auth: {
      Cognito: {
        userPoolId: appConfig.cognitoUserPoolId,
        userPoolClientId: appConfig.cognitoClientId,
        loginWith: {
          email: true,
        },
      },
    },
  });
}

const AuthContext = createContext(null);

function extractGroupsFromSession(session) {
  const rawGroups = session?.tokens?.idToken?.payload?.["cognito:groups"];
  if (Array.isArray(rawGroups)) {
    return rawGroups.map(String);
  }
  if (typeof rawGroups === "string") {
    return rawGroups
      .split(/[,\s]+/)
      .map((g) => g.trim())
      .filter(Boolean);
  }
  return [];
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const refreshSession = useCallback(async () => {
    if (!isCognitoConfigured) {
      setUser(null);
      setLoading(false);
      return null;
    }

    try {
      const current = await getCurrentUser();
      const session = await fetchAuthSession();
      const idPayload = session?.tokens?.idToken?.payload || {};
      const groups = extractGroupsFromSession(session);

      if (!groups.includes("Admin")) {
        await signOut();
        setUser(null);
        setLoading(false);
        return null;
      }

      const profile = {
        username: current.username,
        userId: current.userId,
        email: idPayload.email || current.signInDetails?.loginId || "",
        groups,
        tokenExpiresAt: idPayload.exp ? new Date(idPayload.exp * 1000).toISOString() : null,
      };
      setUser(profile);
      setLoading(false);
      return profile;
    } catch {
      setUser(null);
      setLoading(false);
      return null;
    }
  }, []);

  useEffect(() => {
    refreshSession();
  }, [refreshSession]);

  const login = useCallback(
    async (username, password) => {
      if (!isCognitoConfigured) {
        throw new Error(
          "Cognito is not configured. Set VITE_COGNITO_USER_POOL_ID and VITE_COGNITO_USER_POOL_CLIENT_ID."
        );
      }

      const result = await signIn({ username: username.trim(), password });

      if (result.nextStep?.signInStep === "CONFIRM_SIGN_IN_WITH_NEW_PASSWORD_REQUIRED") {
        return { requiresNewPassword: true };
      }

      if (!result.isSignedIn) {
        throw new Error(`Additional authentication step required: ${result.nextStep?.signInStep}`);
      }

      const session = await fetchAuthSession();
      const groups = extractGroupsFromSession(session);
      if (!groups.includes("Admin")) {
        await signOut();
        throw new Error("Access denied: User does not belong to the Cognito Admin group.");
      }

      const profile = await refreshSession();
      return { requiresNewPassword: false, user: profile };
    },
    [refreshSession]
  );

  const completeNewPassword = useCallback(
    async (newPassword) => {
      const result = await confirmSignIn({ challengeResponse: newPassword });
      if (!result.isSignedIn) {
        throw new Error(`Sign-in incomplete: ${result.nextStep?.signInStep}`);
      }
      const session = await fetchAuthSession();
      const groups = extractGroupsFromSession(session);
      if (!groups.includes("Admin")) {
        await signOut();
        throw new Error("Access denied: User does not belong to the Cognito Admin group.");
      }
      return refreshSession();
    },
    [refreshSession]
  );

  const logout = useCallback(async () => {
    if (isCognitoConfigured) {
      await signOut();
    }
    setUser(null);
  }, []);

  const requestPasswordReset = useCallback(async (username) => {
    if (!isCognitoConfigured) {
      throw new Error("Cognito is not configured.");
    }
    return resetPassword({ username: username.trim() });
  }, []);

  const confirmPasswordReset = useCallback(async (username, confirmationCode, newPassword) => {
    if (!isCognitoConfigured) {
      throw new Error("Cognito is not configured.");
    }
    return confirmResetPassword({
      username: username.trim(),
      confirmationCode: confirmationCode.trim(),
      newPassword,
    });
  }, []);

  const changePassword = useCallback(async (oldPassword, newPassword) => {
    if (!isCognitoConfigured) {
      throw new Error("Cognito is not configured.");
    }
    return updatePassword({ oldPassword, newPassword });
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        isAuthenticated: Boolean(user),
        isCognitoConfigured,
        login,
        completeNewPassword,
        logout,
        requestPasswordReset,
        confirmPasswordReset,
        changePassword,
        refreshSession,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within AuthProvider");
  }
  return ctx;
}
