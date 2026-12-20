import { useCallback, useState, useEffect } from 'react';

import { AuthContext } from './hooks';

export function AuthProvider({ children }) {
  const [token, setToken] = useState(localStorage.getItem('token') || null);
  const isAuthenticated = !!token;

  useEffect(() => {
    if (token) {
      localStorage.setItem('token', token);
    } else {
      localStorage.removeItem('token');
    }
  }, [token]);

  const login = async (username, password) => {
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.detail || 'Login failed');
    history.replaceState(null, '', location.pathname);
    setToken(data.access_token);
  };

  const register = async (username, password, invite) => {
    const res = await fetch('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password, invite }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.detail || 'Registration failed');
    history.replaceState(null, '', location.pathname);
    setToken(data.access_token);
  };

  const logout = () => {
    setToken(null);
  };

  // Helper function to make authenticated fetch calls
  const authFetch = useCallback(
    async (url, options = {}) => {
      const headers = {
        ...options.headers,
        Authorization: `Bearer ${token}`,
      };
      if (
        !options.headers?.['Content-Type'] &&
        !(options.body instanceof FormData)
      ) {
        headers['Content-Type'] = 'application/json';
      }

      const res = await fetch(url, { ...options, headers });
      if (res.status === 401) {
        setToken(null);
        throw new Error('Session expired');
      }
      return res;
    },
    [token],
  );

  return (
    <AuthContext.Provider
      value={{ isAuthenticated, token, login, register, logout, authFetch }}
    >
      {children}
    </AuthContext.Provider>
  );
}
