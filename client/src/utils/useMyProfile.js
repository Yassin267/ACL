import { useAuth } from "../auth/AuthContext.jsx";
export default function useMyProfile(){ const { user } = useAuth(); return user; }
