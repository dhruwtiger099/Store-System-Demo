import { Toaster } from '@/components/ui/sonner';
import { allPermissionKeys, type UserPermissions } from '@/types/sheets';
import React, { createContext, useContext } from 'react';

interface AuthState {
    loggedIn: boolean;
    login: (username: string, password: string) => Promise<boolean>;
    logout: () => void;
    loading: boolean;
    user: UserPermissions;
}

const allPermissionsEnabled = allPermissionKeys.reduce((acc, key) => {
    acc[key] = true;
    return acc;
}, {} as Record<(typeof allPermissionKeys)[number], boolean>);

export const DEMO_USER: UserPermissions = {
    rowIndex: 1,
    username: 'demo',
    password: '',
    name: 'Demo Admin',
    firmNameMatch: 'All',
    ...allPermissionsEnabled,
};

const AuthContext = createContext<AuthState | null>(null);

export const AuthProvider = ({ children }: { children: React.ReactNode }) => {
    async function login(_username: string, _password: string) {
        return true;
    }

    function logout() {
        // Login system disabled in demo mode
    }

    return (
        <AuthContext.Provider
            value={{
                login,
                loggedIn: true,
                logout,
                user: DEMO_USER,
                loading: false,
            }}
        >
            {children}
            <Toaster expand richColors theme="light" closeButton />
        </AuthContext.Provider>
    );
};

export const useAuth = () => {
    const context = useContext(AuthContext);
    if (!context) {
        throw new Error('useAuth must be used within an AuthProvider');
    }
    return context;
};
