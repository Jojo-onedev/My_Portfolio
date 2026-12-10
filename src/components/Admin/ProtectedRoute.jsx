import React from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAdminAuth } from '../../context/AdminAuthContext';
import Loader from '../Loader/Loader';

const ProtectedRoute = () => {
  const { isAuthenticated, loading, mfaSetupRequired } = useAdminAuth();
  const location = useLocation();

  if (loading) return <Loader />;
  if (!isAuthenticated) return <Navigate to="/admin/login" replace />;

  // Strict mode (ADMIN_REQUIRE_2FA): the API only accepts the enrollment
  // endpoints until a second factor is active, so keep the admin there.
  if (mfaSetupRequired && location.pathname !== '/admin/security') {
    return <Navigate to="/admin/security" replace />;
  }

  return <Outlet />;
};

export default ProtectedRoute;
