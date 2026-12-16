import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './context';
import Layout from './components/Layout';
import { Loader } from './components/ui';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import Groups from './pages/Groups';
import GroupDetail from './pages/GroupDetail';
import Students from './pages/Students';
import Teachers from './pages/Teachers';
import Accounts from './pages/Accounts';
import Telegram from './pages/Telegram';
import Profile from './pages/Profile';
import Rewards from './pages/Rewards';
import { StudentHome, StudentRating, StudentRewards, StudentResults } from './pages/StudentPages';

function Protected({ children, admin }) {
  const { user, ready, isAdmin } = useAuth();
  if (!ready) return <Loader />;
  if (!user) return <Navigate to="/login" replace />;
  if (admin && !isAdmin) return <Navigate to="/" replace />;
  return children;
}

export default function App() {
  const { user, ready } = useAuth();
  const isStudent = user?.role === 'student';
  // Foydalanuvchi aniqlanmaguncha marshrutlarni chizmaymiz: aks holda o'quvchi /rating sahifasini
  // yangilaganda o'quvchi marshrutlari hali yo'q bo'lib, "*" uni bosh sahifaga otib yuboradi.
  if (!ready) return <Loader />;
  return (
    <Routes>
      <Route path="/login" element={ready && user ? <Navigate to="/" replace /> : <Login />} />
      <Route element={<Protected><Layout /></Protected>}>
        {isStudent ? (
          <>
            <Route index element={<StudentHome />} />
            <Route path="rating" element={<StudentRating />} />
            <Route path="rewards" element={<StudentRewards />} />
            <Route path="results" element={<StudentResults />} />
          </>
        ) : (
          <>
            <Route index element={<Dashboard />} />
            <Route path="groups" element={<Groups />} />
            <Route path="groups/:id" element={<GroupDetail />} />
            <Route path="students" element={<Students />} />
            <Route path="accounts" element={<Protected admin><Accounts /></Protected>} />
            <Route path="rewards" element={<Protected admin><Rewards /></Protected>} />
            <Route path="teachers" element={<Protected admin><Teachers /></Protected>} />
            <Route path="telegram" element={<Protected admin><Telegram /></Protected>} />
            <Route path="profile" element={<Profile />} />
          </>
        )}
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
