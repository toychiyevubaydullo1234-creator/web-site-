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
import Payments from './pages/Payments';
import CabinetPayments from './pages/CabinetPayments';
import School from './pages/School';
import ClassDetail from './pages/ClassDetail';
import CourseJournal from './pages/CourseJournal';
import Diary from './pages/Diary';
import Marks from './pages/Marks';
import News from './pages/News';
import Rewards from './pages/Rewards';
import { StudentHome, StudentRating, StudentRewards, StudentResults } from './pages/StudentPages';
import { ParentAttendance, ParentCabinet, ParentHome } from './pages/ParentPages';

function Protected({ children, admin }) {
  const { user, ready, isAdmin } = useAuth();
  if (!ready) return <Loader />;
  if (!user) return <Navigate to="/login" replace />;
  if (admin && !isAdmin) return <Navigate to="/" replace />;
  return children;
}

export default function App() {
  const { user, ready } = useAuth();
  // Foydalanuvchi aniqlanmaguncha marshrutlarni chizmaymiz: aks holda o'quvchi /rating sahifasini
  // yangilaganda o'quvchi marshrutlari hali yo'q bo'lib, "*" uni bosh sahifaga otib yuboradi.
  if (!ready) return <Loader />;
  return (
    <Routes>
      <Route path="/login" element={ready && user ? <Navigate to="/" replace /> : <Login />} />
      <Route element={<Protected><Layout /></Protected>}>
        {user?.role === 'parent' ? (
          <Route element={<ParentCabinet />}>
            <Route index element={<ParentHome />} />
            <Route path="diary" element={<Diary />} />
            <Route path="marks" element={<Marks />} />
            <Route path="attendance" element={<ParentAttendance />} />
            <Route path="payments" element={<CabinetPayments />} />
            <Route path="results" element={<StudentResults />} />
            <Route path="rating" element={<StudentRating />} />
          </Route>
        ) : user?.role === 'student' ? (
          <>
            <Route index element={<StudentHome />} />
            <Route path="diary" element={<Diary />} />
            <Route path="marks" element={<Marks />} />
            <Route path="payments" element={<CabinetPayments />} />
            <Route path="rating" element={<StudentRating />} />
            <Route path="rewards" element={<StudentRewards />} />
            <Route path="results" element={<StudentResults />} />
          </>
        ) : (
          <>
            <Route index element={<Dashboard />} />
            <Route path="groups" element={<Groups />} />
            <Route path="groups/:id" element={<GroupDetail />} />
            <Route path="school" element={<School />} />
            <Route path="school/class/:id" element={<ClassDetail />} />
            <Route path="school/course/:id" element={<CourseJournal />} />
            <Route path="students" element={<Students />} />
            <Route path="news" element={<News />} />
            <Route path="accounts" element={<Protected admin><Accounts key="all" /></Protected>} />
            <Route path="parents" element={<Protected admin><Accounts key="parents" only="parent" /></Protected>} />
            <Route path="payments" element={<Protected admin><Payments /></Protected>} />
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
