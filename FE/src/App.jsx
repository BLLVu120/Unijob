import { useState, useEffect } from 'react';
import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { ROLE_HOME } from './constants/routes';
import { pageTitleFor } from './utils/pageTitle';
import { getCurrentUser, logout } from './services/authService';

import MainLayout from './layouts/MainLayout';
import CandidateLayout from './layouts/CandidateLayout';
import EmployerLayout from './layouts/EmployerLayout';
import InternalLayout from './layouts/InternalLayout';

import Home from './pages/Home';
import Login from './pages/Login';
import Register from './pages/Register';
import EmailVerificationPage from './pages/EmailVerificationPage';
import VerificationConfirmationPage from './pages/VerificationConfirmationPage';
import PaymentResultPage from './pages/PaymentResultPage';
import CompanyPage from './pages/CompanyPage';
import JobPage from './pages/JobPage';
import JobDetailPage from './pages/JobDetailPage';
import CompanyDetailPage from './pages/CompanyDetailPage';

import CandidateChat from './pages/candidate/CandidateChat';
import CandidateProfile from './pages/candidate/CandidateProfile';
import ChangePassword from './pages/ChangePassword';
import JobApplied from './pages/candidate/JobApplied';
import SavedJobs from './pages/candidate/SavedJobs';
import InterviewSchedule from './pages/candidate/InterviewSchedule';

import CompanyProfile from './pages/employer/CompanyProfile';
import Subscription from './pages/employer/Subscription';
import TransactionHistory from './pages/employer/TransactionHistory';
import CompanyChat from './pages/employer/CompanyChat';
import CandidateList from './pages/employer/CandidateList';
import JobManagement from './pages/employer/JobManagement';

import UserManagement from './pages/admin/UserManagement';
import CompanyManagement from './pages/admin/CompanyManagement';
import JobApproval from './pages/admin/JobApproval';

import ProtectedRoute from './components/ProtectedRoute';
import PublicRoute from './components/PublicRoute';
import ForbiddenPage from './pages/ForbiddenPage';
import NotFoundPage from './pages/NotFoundPage';

export default function App() {
  // Tiêu đề tab trình duyệt theo trang đang xem
  const { pathname } = useLocation();
  useEffect(() => {
    document.title = pageTitleFor(pathname);
  }, [pathname]);

  const [user, setUser] = useState(getCurrentUser);

  const handleLogout = () => {
    logout();
    setUser(null);
  };

  return (
    <Routes>
      {/* Trang công khai + khu vực ứng viên: nhà tuyển dụng / admin không vào được */}
      <Route element={<PublicRoute />}>
        <Route element={<MainLayout user={user} onLogout={handleLogout} />}>
          <Route path="/" element={<Home />} />
          <Route path="/login" element={<Login setUser={setUser} />} />
          <Route path="/register" element={<Register />} />
          <Route path="/verify-email" element={<EmailVerificationPage />} />
          <Route path="/verify-success" element={<VerificationConfirmationPage />} />

          <Route path="/jobs" element={<JobPage />} />
          <Route path="/job-detail/:id" element={<JobDetailPage />} />

          <Route path="/company" element={<CompanyPage />} />
          <Route path="/company-detail/:id" element={<CompanyDetailPage />} />

          <Route element={<ProtectedRoute user={user} allowedRoles={['candidate']} />}>
            <Route path="/candidate" element={<CandidateLayout />}>
              <Route path="profile" element={<CandidateProfile />} />
              <Route path="change-password" element={<ChangePassword />} />
              <Route path="messages" element={<CandidateChat />} />
              <Route path="applied-jobs" element={<JobApplied />} />
              <Route path="saved-jobs" element={<SavedJobs />} />
              <Route path="interviews" element={<InterviewSchedule />} />
            </Route>
          </Route>

          <Route path="/403" element={<ForbiddenPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Route>

      {/* Khu vực nhà tuyển dụng: thanh bên tối như admin, không có navbar / footer công khai */}
      <Route element={<ProtectedRoute allowedRoles={['employer']} />}>
        <Route element={<EmployerLayout onLogout={handleLogout} />}>
          <Route path="/payment/result" element={<PaymentResultPage />} />
          <Route path="/employer">
            <Route index element={<Navigate to={ROLE_HOME.employer} replace />} />
            <Route path="company-profile" element={<CompanyProfile />} />
            <Route path="subscription" element={<Subscription />} />
            <Route path="transactions" element={<TransactionHistory />} />
            <Route path="messages" element={<CompanyChat />} />
            <Route path="candidates" element={<CandidateList />} />
            <Route path="jobs" element={<JobManagement />} />
            <Route path="change-password" element={<ChangePassword />} />
          </Route>
        </Route>
      </Route>

      <Route element={<ProtectedRoute allowedRoles={['admin']} />}>
        <Route path="/internal/admin" element={<InternalLayout onLogout={handleLogout} />}>
          <Route index element={<UserManagement />} />
          <Route path="users" element={<UserManagement />} />
          <Route path="companies" element={<CompanyManagement />} />
          <Route path="job-approval" element={<JobApproval />} />
        </Route>
      </Route>
    </Routes>
  );
}