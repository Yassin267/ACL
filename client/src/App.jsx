import { Routes, Route, useLocation, useNavigate } from 'react-router-dom';
import { useEffect, useState } from 'react';
import Sidebar from './components/Sidebar.jsx';
import FlashSaleBanner from './components/FlashSaleBanner.jsx';
import ToastContainer from './components/ToastContainer.jsx';
import LoadingSpinner from './components/LoadingSpinner.jsx';
import RoleGuard from './components/RoleGuard.jsx';
import { useAuth } from './auth/AuthContext.jsx';
import { useLoading } from './context/LoadingContext.jsx';
import { Academic, Roles } from './utils/role.js';
import * as eventsApi from './api/events.js';

// Public
import Home from './pages/Public/Home.jsx';
import Login from './pages/Public/Login.jsx';
import Signup from './pages/Public/Signup.jsx';
import Contact from './pages/Public/Contact.jsx';
import ActivePolls from './pages/Public/ActivePolls.jsx';

// Shared (academics)
import EventsList from './pages/Events/EventsList.jsx';
import EventDetails from './pages/Events/EventDetails.jsx';
import GymPage from './pages/Gym/GymPage.jsx';
import MyRegistrations from './pages/Registrations/MyRegistrations.jsx';
import CourtsPage from './pages/Courts/CourtsPage.jsx';
import Favorites from './pages/Public/Favorites.jsx';
import MyWallet from './pages/MyWallet.jsx';
import LoyaltyVendors from './pages/Public/LoyaltyVendors.jsx';
import SubscriptionPage from './pages/Public/SubscriptionPage.jsx';
import SuggestEventPage from './pages/Events/SuggestEventPage.jsx';
import EventSuggestionsPage from './pages/Admin/EventSuggestionsPage.jsx';

// Professor
import CreateWorkshop from './pages/Professor/CreateWorkshop.jsx';
import MyWorkshops from './pages/Professor/MyWorkshops.jsx';
import EditWorkshops from './pages/Professor/EditWorkshops.jsx';

// Vendor
import VendorDash from './pages/Vendor/Dashboard.jsx';
import Bazaars from './pages/Vendor/Bazaars.jsx';
import PlatformRequest from './pages/Vendor/PlatformRequest.jsx';
import MyRequests from './pages/Vendor/MyRequests.jsx';
import UploadDocs from './pages/Vendor/UploadDocs.jsx';
import Loyalty from './pages/Vendor/Loyalty.jsx';

// Admin
import AdminDash from './pages/Admin/Dashboard.jsx';
import Users from './pages/Admin/Users.jsx';
import CreateUser from './pages/Admin/CreateUser.jsx';
import AdminEvents from './pages/Admin/AdminEvents.jsx';
import AdminRegs from './pages/Admin/Registrations.jsx';
import AdminVendorQ from './pages/Admin/VendorQueue.jsx';
import AttendeeReport from './pages/Admin/AttendeeReport.jsx';
import SalesReport from './pages/Admin/SalesReport.jsx';

// EO
import EODash from './pages/EO/Dashboard.jsx';
import EOCreate from './pages/EO/CreateEvent.jsx';
import EOEvents from './pages/EO/EventsManage.jsx';
import EOVendorQ from './pages/EO/VendorQueue.jsx';
import EOWorkshops from './pages/EO/WorkshopQueue.jsx';
import GymManage from './pages/Gym/GymManage.jsx';
import AttendanceReport from './pages/EO/AttendanceReport.jsx';
import Reports from './pages/EO/Reports.jsx';

const defaultRouteByRole = {
  [Roles.STUDENT]:'/events',
  [Roles.STAFF]:'/events',
  [Roles.TA]:'/events',
  [Roles.PROFESSOR]:'/prof/workshops/mine',
  [Roles.VENDOR]:'/vendor',
  [Roles.EVENT_OFFICE]:'/eo',
  [Roles.ADMIN]:'/admin'
};

const roleAllowedPrefixes = {
  [Roles.ADMIN]: ['/admin'],
  [Roles.EVENT_OFFICE]: ['/eo', '/events'],
  [Roles.VENDOR]: ['/vendor', '/events', '/loyalty'],
  [Roles.PROFESSOR]: ['/prof', '/events', '/gym', '/registrations', '/favorites', '/wallet', '/loyalty', '/courts', '/subscription'],
  [Roles.STUDENT]: ['/events', '/gym', '/registrations', '/favorites', '/wallet', '/loyalty', '/courts', '/subscription'],
  [Roles.STAFF]: ['/events', '/gym', '/registrations', '/favorites', '/wallet', '/loyalty', '/courts', '/subscription'],
  [Roles.TA]: ['/events', '/gym', '/registrations', '/favorites', '/wallet', '/loyalty', '/courts', '/subscription']
};

const canAccessPath = (role, path) => {
  if (!role || !path) return false;
  const prefixes = roleAllowedPrefixes[role] || [];
  return prefixes.some(p => path.startsWith(p));
};

const getLastPathForUser = (user) => {
  if (!user) return null;
  try {
    const map = JSON.parse(localStorage.getItem('lastVisitedPathByUser') || '{}');
    const key = user.id || user.email;
    return key ? map[key] : null;
  } catch {
    return null;
  }
};

const setLastPathForUser = (user, path) => {
  if (!user || !path) return;
  try {
    const map = JSON.parse(localStorage.getItem('lastVisitedPathByUser') || '{}');
    const key = user.id || user.email;
    if (key) {
      map[key] = path;
      localStorage.setItem('lastVisitedPathByUser', JSON.stringify(map));
    }
    localStorage.setItem('lastVisitedPath', path);
  } catch {
    // ignore storage errors
  }
};

function DevBar(){
  const q = new URLSearchParams(location.search);
  if(q.get('dev')!=='1') return null;
  return <div className="devbar small">DEV ON • all requests logged in server; add <span class="kbd">?dev=1</span> to toggle</div>;
}

export default function App(){
  const { user, loading } = useAuth();
  const { startLoading, stopLoading } = useLoading();
  const location = useLocation();
  const navigate = useNavigate();
  const [flashSaleEvents, setFlashSaleEvents] = useState([]);

  // Fetch flash sale events for Academic users
  useEffect(() => {
    const fetchFlashSaleEvents = async () => {
      if (user && Academic.has(user.role)) {
        try {
          const response = await eventsApi.listEvents();
          console.log('📊 All events:', response.events?.length);
          const flashEvents = (response.events || []).filter(e => e.isFlashSale);
          console.log('⚡ Flash sale events:', flashEvents.length, flashEvents.map(e => ({ title: e.title, isFlashSale: e.isFlashSale, deadline: e.registrationDeadline })));
          setFlashSaleEvents(flashEvents);
        } catch (err) {
          console.error('Failed to fetch flash sale events:', err);
        }
      } else {
        setFlashSaleEvents([]);
      }
    };
    fetchFlashSaleEvents();
  }, [user]);

  // Save current path whenever location changes (but not login/signup/home)
  useEffect(() => {
    if (user && !['/login', '/signup', '/', '/contact'].includes(location.pathname)) {
      setLastPathForUser(user, location.pathname);
    }
  }, [location.pathname, user]);

  // Show loading on route transitions
  useEffect(() => {
    startLoading();
    const timer = setTimeout(() => {
      stopLoading();
    }, 300); // Show loading for minimum 300ms
    return () => clearTimeout(timer);
  }, [location.pathname, startLoading, stopLoading]);

  // Post-login redirect to last visited path or role dashboard (only if allowed for role)
  useEffect(() => {
    if (loading || !user) return; // Don't redirect while loading or if no user
    
    if(['/','/login','/signup'].includes(location.pathname)){
      const storedPath = getLastPathForUser(user) || localStorage.getItem('lastVisitedPath');
      const defaultRoute = defaultRouteByRole[user.role] || '/events';
      const target = (storedPath && storedPath !== '/login' && storedPath !== '/signup' && storedPath !== '/' && canAccessPath(user.role, storedPath))
        ? storedPath
        : defaultRoute;

      if(location.pathname !== '/contact' && target && location.pathname !== target){
        navigate(target, { replace: true });
      }
    }
  }, [user, location.pathname, loading, navigate]);

  // Show loading screen while checking authentication
  if (loading) {
    return (
      <div style={{ 
        display: 'flex', 
        justifyContent: 'center', 
        alignItems: 'center', 
        height: '100vh',
        fontSize: '18px',
        color: '#666'
      }}>
        Loading...
      </div>
    );
  }

  return (
    <>
      <LoadingSpinner />
      <ToastContainer />
      {/* Replace top navbar with left sidebar for logged-in users */}
      {(user && !['/','/login','/signup','/contact'].includes(location.pathname)) && <Sidebar/>}
      {/* Flash Sale Banner for Academic users */}
      {user && Academic.has(user.role) && flashSaleEvents.length > 0 && !['/','/login','/signup','/contact'].includes(location.pathname) && (
        <FlashSaleBanner events={flashSaleEvents} />
      )}
      <div className={`container ${user && !['/','/login','/signup','/contact'].includes(location.pathname) ? 'with-sidebar':''}`} style={{paddingTop: (['/','/login','/signup','/contact'].includes(location.pathname) ? 0 : undefined)}}>
        <Routes>
          <Route path="/" element={<Home/>}/>
          <Route path="/login" element={<Login/>}/>
          <Route path="/signup" element={<Signup/>}/>
          <Route path="/contact" element={<Contact/>}/>
          <Route path="/polls" element={<ActivePolls />} />

          {/* Shared academic */}
          <Route path="/events" element={<RoleGuard allow={[...Academic]}><EventsList/></RoleGuard>}/>
          <Route path="/events/suggest" element={<RoleGuard allow={[...Academic]}><SuggestEventPage/></RoleGuard>}/>
          <Route path="/events/:id" element={<RoleGuard allow={[...Academic, Roles.VENDOR, Roles.EVENT_OFFICE, Roles.ADMIN]}><EventDetails/></RoleGuard>}/>
          <Route path="/subscription" element={<RoleGuard allow={[...Academic]}><SubscriptionPage/></RoleGuard>}/>
          <Route path="/loyalty/vendors" element={<RoleGuard allow={[...Academic, Roles.EVENT_OFFICE, Roles.ADMIN]}><LoyaltyVendors/></RoleGuard>}/>
          <Route path="/gym" element={<RoleGuard allow={[...Academic]}><GymPage/></RoleGuard>}/>
          <Route path="/registrations" element={<RoleGuard allow={[...Academic]}><MyRegistrations/></RoleGuard>}/>
          <Route path="/favorites" element={<RoleGuard allow={[...Academic]}><Favorites/></RoleGuard>}/>
          <Route path="/courts" element={<RoleGuard allow={[Roles.STUDENT]}><CourtsPage/></RoleGuard>}/>
          <Route path="/wallet" element={<RoleGuard allow={[...Academic]}><MyWallet/></RoleGuard>}/>

          {/* Professor */}
          <Route path="/prof/workshops/create" element={<RoleGuard allow={[Roles.PROFESSOR]}><CreateWorkshop/></RoleGuard>}/>
          <Route path="/prof/workshops/mine" element={<RoleGuard allow={[Roles.PROFESSOR]}><MyWorkshops/></RoleGuard>}/>
          <Route path="/prof/workshops/edit" element={<RoleGuard allow={[Roles.PROFESSOR]}><EditWorkshops/></RoleGuard>}/>

          {/* Vendor */}
          <Route path="/vendor" element={<RoleGuard allow={[Roles.VENDOR]}><VendorDash/></RoleGuard>}/>
          <Route path="/vendor/bazaars" element={<RoleGuard allow={[Roles.VENDOR]}><Bazaars/></RoleGuard>}/>
          <Route path="/vendor/platform" element={<RoleGuard allow={[Roles.VENDOR]}><PlatformRequest/></RoleGuard>}/>
          <Route path="/vendor/requests" element={<RoleGuard allow={[Roles.VENDOR]}><MyRequests/></RoleGuard>}/>
          <Route path="/vendor/upload-taxcard" element={<RoleGuard allow={[Roles.VENDOR]}><UploadDocs/></RoleGuard>}/>
          <Route path="/vendor/loyalty" element={<RoleGuard allow={[Roles.VENDOR]}><Loyalty/></RoleGuard>}/>

          {/* Admin */}
          <Route path="/admin" element={<RoleGuard allow={[Roles.ADMIN]}><AdminDash/></RoleGuard>}/>
          <Route path="/admin/users" element={<RoleGuard allow={[Roles.ADMIN]}><Users/></RoleGuard>}/>
          <Route path="/admin/create-user" element={<RoleGuard allow={[Roles.ADMIN]}><CreateUser/></RoleGuard>}/>
          <Route path="/admin/events" element={<RoleGuard allow={[Roles.ADMIN]}><AdminEvents/></RoleGuard>}/>
          <Route path="/admin/suggestions" element={<RoleGuard allow={[Roles.ADMIN, Roles.EVENT_OFFICE]}><EventSuggestionsPage/></RoleGuard>}/>
          <Route path="/admin/registrations" element={<RoleGuard allow={[Roles.ADMIN]}><AdminRegs/></RoleGuard>}/>
          <Route path="/admin/vendor-queue" element={<RoleGuard allow={[Roles.ADMIN]}><AdminVendorQ/></RoleGuard>}/>
          <Route path="/admin/events/attendance-report" element={<RoleGuard allow={[Roles.ADMIN]}><AttendanceReport/></RoleGuard>} />
          <Route path="/admin/events/sales-report" element={<RoleGuard allow={[Roles.ADMIN]}><SalesReport/></RoleGuard>} />
          <Route path="/admin/events/reports" element={<RoleGuard allow={[Roles.ADMIN]}><Reports/></RoleGuard>} />

          {/* EO */}
          <Route path="/eo" element={<RoleGuard allow={[Roles.EVENT_OFFICE]}><EODash/></RoleGuard>}/>
          <Route path="/eo/events/create" element={<RoleGuard allow={[Roles.EVENT_OFFICE]}><EOCreate/></RoleGuard>}/>
          <Route path="/eo/events" element={<RoleGuard allow={[Roles.EVENT_OFFICE]}><EOEvents/></RoleGuard>}/>
          <Route path="/eo/vendor-queue" element={<RoleGuard allow={[Roles.EVENT_OFFICE]}><EOVendorQ/></RoleGuard>}/>
          <Route path="/eo/workshops" element={<RoleGuard allow={[Roles.EVENT_OFFICE]}><EOWorkshops/></RoleGuard>}/>
          <Route path="/eo/gym" element={<RoleGuard allow={[Roles.EVENT_OFFICE]}><GymManage/></RoleGuard>}/>
          <Route path="/eo/events/attendance-report" element={<RoleGuard allow={[Roles.EVENT_OFFICE]}><AttendanceReport/></RoleGuard>} />
          <Route path="/eo/events/sales-report" element={<RoleGuard allow={[Roles.EVENT_OFFICE]}><SalesReport/></RoleGuard>} />
          <Route path="/eo/events/reports" element={<RoleGuard allow={[Roles.EVENT_OFFICE]}><Reports/></RoleGuard>} />
        </Routes>
      </div>
      <DevBar/>
    </>
  );
}
