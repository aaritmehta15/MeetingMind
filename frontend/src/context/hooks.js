import { createContext, useContext } from 'react';

export const ThemeContext = createContext(null);
export const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);
export const useTheme = () => useContext(ThemeContext);
