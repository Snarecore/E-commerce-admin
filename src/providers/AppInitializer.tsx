import { useEffect, useRef } from "react";
import { useSetAtom } from "jotai";
import { useNavigate } from "react-router-dom";
import { userAtom, User, userLoadedAtom } from "../store/user-store";
import { getData, isApiError, onSessionExpired, refreshAccessToken } from "../services/api-service";
import {
    getStoredUser,
    setStoredUser,
    removeStoredUser,
    recordUserActivity,
    subscribeAuthEvents,
    purgeLegacyAuthStorage,
} from "../utils/auth-storage";
import { queryClient } from "../config/query-client";

const AppInitializer = () => {
    const setUser = useSetAtom(userAtom);
    const setUserLoaded = useSetAtom(userLoadedAtom);
    const navigate = useNavigate();
    const initializedRef = useRef(false);

    // Initial session load. The httpOnly cookie is the source of truth, so the server is
    // always asked, even when no profile hint is stored in this browser.
    useEffect(() => {
        if (initializedRef.current) return;
        initializedRef.current = true;
        purgeLegacyAuthStorage();

        const initSession = async () => {
            const storedUser = getStoredUser();
            try {
                const data = await getData<{ data?: Partial<User> & { _id?: string }; user?: Partial<User> & { _id?: string } }>({ url: "auth/admin/me" });
                const userData = data?.data || data?.user;
                if (!userData) throw new Error("Empty session response");
                const mergedUser: User = {
                    id: userData.id || userData._id || storedUser?.id || "",
                    name: userData.name || storedUser?.name || "Admin",
                    email: userData.email || storedUser?.email || "",
                    role: userData.role || storedUser?.role || "admin",
                };
                setUser(mergedUser);
                setStoredUser(mergedUser);
                recordUserActivity();
            } catch (e) {
                // Network failure: keep the hint so an offline blip does not log the admin out.
                // Any HTTP error (401 after a failed refresh, 403 for a non-admin): signed out.
                if (isApiError(e) && e.status === 0 && storedUser) {
                    setUser(storedUser);
                } else {
                    if (storedUser) removeStoredUser();
                    try { queryClient.clear(); } catch { /* empty */ }
                    setUser(null);
                }
            } finally {
                setUserLoaded(true);
            }
        };

        initSession();
    }, [setUser, setUserLoaded]);

    // Signed out in this tab (server said the session is gone) or in another tab (BroadcastChannel):
    // clear the user and cached data, then route to /login without a full page reload.
    useEffect(() => {
        const signOutLocally = () => {
            setUser(null);
            setUserLoaded(true);
            try {
                queryClient.clear();
            } catch { /* empty */ }
            if (typeof window !== "undefined" && !window.location.pathname.includes("/login")) {
                navigate("/login", { replace: true });
            }
        };

        const unsubscribeExpiry = onSessionExpired(signOutLocally);
        const unsubscribeTabs = subscribeAuthEvents((event) => {
            if (event.type === "LOGOUT") signOutLocally();
        });
        return () => {
            unsubscribeExpiry();
            unsubscribeTabs();
        };
    }, [setUser, setUserLoaded, navigate]);

    // Proactive background refresh: rotates the access cookie every 10 minutes while signed in
    useEffect(() => {
        let lastRefreshTime = Date.now();

        const intervalId = setInterval(async () => {
            if (!getStoredUser()) return;

            const now = Date.now();
            if (now - lastRefreshTime >= 600000) {
                lastRefreshTime = now;
                await refreshAccessToken();
            }
        }, 30000);

        return () => clearInterval(intervalId);
    }, []);

    // User activity tracking: tracks clicks, keystrokes, mouse moves
    useEffect(() => {
        const handleActivity = () => {
            recordUserActivity();
        };

        window.addEventListener("mousedown", handleActivity, { passive: true });
        window.addEventListener("keydown", handleActivity, { passive: true });
        window.addEventListener("scroll", handleActivity, { passive: true });
        window.addEventListener("touchstart", handleActivity, { passive: true });

        return () => {
            window.removeEventListener("mousedown", handleActivity);
            window.removeEventListener("keydown", handleActivity);
            window.removeEventListener("scroll", handleActivity);
            window.removeEventListener("touchstart", handleActivity);
        };
    }, []);

    // Cross-tab fallback for browsers without BroadcastChannel
    useEffect(() => {
        const handleStorageChange = (e: StorageEvent) => {
            if (e.key !== "user") return;
            if (!e.newValue) {
                setUser(null);
                try { queryClient.clear(); } catch { /* empty */ }
                if (!window.location.pathname.includes("/login")) navigate("/login", { replace: true });
                return;
            }
            try {
                setUser(JSON.parse(e.newValue));
            } catch { /* empty */ }
        };

        window.addEventListener("storage", handleStorageChange);
        return () => window.removeEventListener("storage", handleStorageChange);
    }, [setUser, navigate]);

    return null;
};

export default AppInitializer;
