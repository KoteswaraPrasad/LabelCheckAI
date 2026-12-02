import { Outlet } from "react-router-dom";
import useAuth from "../../context/useAuth";
import ClassicNavbar from "../ClassicNavbar";
import GlassNavbar from "../GlassNavbar";

export const AppLayout = () => {
  const { isAuthenticated } = useAuth();

  return (
    <div className="min-h-screen bg-[#F4F7F5] text-[#0F1F1A] flex flex-col">
      {isAuthenticated ? <GlassNavbar /> : <ClassicNavbar />}

      <main
        className={`flex-1 px-4 sm:px-6 lg:px-8 pb-10 max-w-7xl w-full mx-auto ${
          isAuthenticated ? "lc-auth-main" : "pt-8"
        }`}
      >
        <Outlet />
      </main>
    </div>
  );
};

export default AppLayout;
