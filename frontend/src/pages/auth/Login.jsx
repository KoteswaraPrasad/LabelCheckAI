import { useState } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import useAuth from "../../context/useAuth";
import ClassicNavbar from "../../components/ClassicNavbar";
import GlassNavbar from "../../components/GlassNavbar";
import GoogleAuthButton from "../../components/GoogleAuthButton";
import { ShieldCheck, Mail, Lock, Eye, EyeOff, ArrowRight, ArrowLeft } from "lucide-react";
import Button from "../../components/ui/Button";
import Input from "../../components/ui/Input";
import toast from "react-hot-toast";

export const Login = () => {
  const { login, isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [formData, setFormData] = useState({
    email: "",
    password: "",
  });
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");

  const from = location.state?.from?.pathname || "/dashboard";

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
    if (error) setError("");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (!formData.email.trim() || !formData.password) {
      setError("Please fill in both email and password.");
      return;
    }

    setIsLoading(true);
    try {
      const result = await login(formData);
      if (result.success) {
        toast.success(`Welcome back, ${result.user?.name || "User"}!`);
        navigate(from, { replace: true });
      }
    } catch (err) {
      setError(err.message || "Failed to sign in. Please verify your credentials.");
      toast.error(err.message || "Invalid credentials");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F4F7F5] text-[#0F1F1A] flex flex-col">
      {isAuthenticated ? <GlassNavbar /> : <ClassicNavbar />}
      <div
        className={`w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 ${
          isAuthenticated ? "pt-28" : "pt-6"
        }`}
      >
        <Link
          to="/"
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white border border-[#E3EAE6] text-xs font-semibold text-[#0F1F1A] hover:text-[#047857] hover:border-[#047857]/40 shadow-2xs transition-all"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back</span>
        </Link>
      </div>
      <div className="flex-1 flex flex-col justify-center py-8 sm:px-6 lg:px-8">
        <div className="sm:mx-auto sm:w-full sm:max-w-md text-center">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-[#047857] text-white shadow-lg shadow-emerald-950/15 mb-4">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <h2 className="text-2xl font-bold tracking-tight text-[#0F1F1A]">
            Sign in to LabelCheck AI
          </h2>
          <p className="mt-1.5 text-xs text-[#3F524A]">
            Packaged product label compliance review and inspection platform
          </p>
        </div>

        <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md px-4 sm:px-0">
          <div className="bg-white py-8 px-6 sm:px-10 shadow-sm border border-[#E3EAE6] rounded-2xl">
            {error && (
              <div className="mb-6 p-3.5 rounded-xl bg-rose-50 border border-rose-200/80 text-rose-700 text-xs font-medium">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <Input
                label="Email Address"
                name="email"
                type="email"
                required
                autoComplete="email"
                placeholder="name@company.com"
                icon={Mail}
                value={formData.email}
                onChange={handleChange}
              />

              <div className="relative">
                <Input
                  label="Password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  required
                  autoComplete="current-password"
                  placeholder="••••••••"
                  icon={Lock}
                  value={formData.password}
                  onChange={handleChange}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-[34px] text-slate-400 hover:text-slate-600 p-1"
                  tabIndex={-1}
                >
                  {showPassword ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>

              <div className="pt-2">
                <Button
                  type="submit"
                  variant="primary"
                  className="w-full justify-center py-2.5"
                  isLoading={isLoading}
                >
                  Sign In
                </Button>
              </div>
            </form>

            <div className="relative my-6">
              <div className="absolute inset-0 flex items-center" aria-hidden="true">
                <div className="w-full border-t border-[#E3EAE6]" />
              </div>
              <div className="relative flex justify-center text-xs">
                <span className="px-3 bg-white text-[#3F524A] font-medium">
                  Or continue with
                </span>
              </div>
            </div>

            <GoogleAuthButton
              disabled={isLoading}
              onSuccess={() => navigate(from, { replace: true })}
              onError={(msg) => setError(msg)}
            />

            <div className="mt-6 pt-6 border-t border-[#E3EAE6] text-center">
              <p className="text-xs text-[#3F524A]">
                Don't have an account yet?{" "}
                <Link
                  to="/register"
                  className="font-semibold text-[#047857] hover:text-[#065f46] inline-flex items-center gap-1 ml-1"
                >
                  Create one now <ArrowRight className="w-3 h-3" />
                </Link>
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Login;
