import { Navigate } from "react-router-dom";
import { useAuth } from "../auth/AuthContext.jsx";

export default function RoleGuard({ allow, children }){
  const { user } = useAuth();
  if(!user) return <Navigate to="/login" replace/>;
  if(allow && !allow.includes(user.role)) return <Navigate to="/" replace/>;
  return children;
}
