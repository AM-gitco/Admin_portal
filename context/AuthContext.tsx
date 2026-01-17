"use client";

import { createContext, useContext, useEffect, useState } from "react";
import { onAuthStateChanged, User, signOut as firebaseSignOut } from "firebase/auth";
import { auth } from "@/lib/firebase";
import { useRouter, usePathname } from "next/navigation";

interface AuthContextType {
    user: User | null;
    loading: boolean;
    logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType>({
    user: null,
    loading: true,
    logout: async () => { },
});

export const useAuth = () => useContext(AuthContext);

export const AuthProvider = ({ children }: { children: React.ReactNode }) => {
    const [user, setUser] = useState<User | null>(null);
    const [loading, setLoading] = useState(true);
    const router = useRouter();
    const pathname = usePathname();

    useEffect(() => {
        const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
            if (currentUser) {
                const now = Date.now();
                const savedLoginTime = localStorage.getItem("loginTime");

                if (savedLoginTime && now - parseInt(savedLoginTime) > 6 * 60 * 60 * 1000) {
                    // Session expired
                    await firebaseSignOut(auth);
                    localStorage.removeItem("loginTime");
                    setUser(null);
                    router.push("/login");
                    return;
                }

                if (!savedLoginTime) {
                    localStorage.setItem("loginTime", now.toString());
                }

                setUser(currentUser);
                if (pathname.startsWith("/login")) {
                    router.push("/");
                }
            } else {
                localStorage.removeItem("loginTime");
                setUser(null);
                if (!pathname.startsWith("/login")) {
                    router.push("/login");
                }
            }
            setLoading(false);
        });

        // periodic check every minute
        const interval = setInterval(() => {
            const savedLoginTime = localStorage.getItem("loginTime");
            if (savedLoginTime && Date.now() - parseInt(savedLoginTime) > 6 * 60 * 60 * 1000) {
                firebaseSignOut(auth).then(() => {
                    localStorage.removeItem("loginTime");
                    setUser(null);
                    router.push("/login");
                });
            }
        }, 60000);

        return () => {
            unsubscribe();
            clearInterval(interval);
        };
    }, [pathname, router]);

    const logout = async () => {
        localStorage.removeItem("loginTime");
        await firebaseSignOut(auth);
        router.push("/login");
    };

    if (loading) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-slate-100 dark:bg-slate-950">
                <div className="text-slate-500 animate-pulse">Loading Tapn Tools...</div>
            </div>
        );
    }

    return (
        <AuthContext.Provider value={{ user, loading, logout }}>
            {children}
        </AuthContext.Provider>
    );
};
