import { BrowserRouter as Router, Routes, Route } from "react-router";
import SignIn from "./pages/AuthPages/SignIn";
import NotFound from "./pages/OtherPage/NotFound";
import UserProfiles from "./pages/UserProfiles";
import AppLayout from "./layout/AppLayout";
import { ScrollToTop } from "./components/common/ScrollToTop";
import Home from "./pages/Dashboard/Home";
import Informations from "./pages/Content/Information";
import UserManagement from "./pages/Users/UserManagement";
import CompanyManagement from "./pages/Companies/CompanyManagement";
import SosMonitoring from "./pages/Sos/SosMonitoring";
import AttendanceMonitoring from "./pages/Attendance/AttendanceMonitoring";
import IncidentManagement from "./pages/Incidents/IncidentManagement";
import BriefingManagement from "./pages/Briefings/BriefingManagement";
import RegulationManagement from "./pages/Regulations/RegulationManagement";
import ProductManagement from "./pages/Products/ProductManagement";
import TransactionManagement from "./pages/Transactions/TransactionManagement";
import ChatMonitoring from "./pages/Chats/ChatMonitoring";
import ProtectedRoute from "./components/auth/ProtectedRoute";
import { AuthProvider } from "./context/AuthContext";
import { ROLES } from "./constants/roles";

export default function App() {
  return (
    <AuthProvider>
      <Router>
        <ScrollToTop />
        <Routes>
          <Route element={<ProtectedRoute />}>
            <Route element={<AppLayout />}>
              <Route path="/home" element={<Home />} />
              <Route path="/profile" element={<UserProfiles />} />

              <Route element={<ProtectedRoute allowedRoles={[ROLES.SUPER_ADMIN]} />}>
                <Route path="/kenalan-yuk" element={<Informations />} />
                <Route path="/products" element={<ProductManagement />} />
                <Route path="/transactions" element={<TransactionManagement />} />
                <Route path="/chats" element={<ChatMonitoring />} />
              </Route>

              <Route element={<ProtectedRoute allowedRoles={[ROLES.SUPER_ADMIN, ROLES.HSE]} />}>
                <Route path="/users" element={<UserManagement />} />
                <Route path="/companies" element={<CompanyManagement />} />
                <Route path="/sos" element={<SosMonitoring />} />
                <Route path="/attendance" element={<AttendanceMonitoring />} />
                <Route path="/briefings" element={<BriefingManagement />} />
              </Route>

              <Route
                element={<ProtectedRoute allowedRoles={[ROLES.SUPER_ADMIN, ROLES.HSE, ROLES.DISNAKER]} />}
              >
                <Route path="/incidents" element={<IncidentManagement />} />
              </Route>

              <Route element={<ProtectedRoute allowedRoles={[ROLES.SUPER_ADMIN, ROLES.DISNAKER]} />}>
                <Route path="/regulations" element={<RegulationManagement />} />
              </Route>
            </Route>
          </Route>

          <Route index path="/" element={<SignIn />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </Router>
    </AuthProvider>
  );
}
