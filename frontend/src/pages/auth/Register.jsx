import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import useAuth from "../../context/useAuth";
import ClassicNavbar from "../../components/ClassicNavbar";
import GlassNavbar from "../../components/GlassNavbar";
import GoogleAuthButton from "../../components/GoogleAuthButton";
import { ShieldCheck, User, Mail, Lock, Eye, EyeOff, ArrowRight, ArrowLeft } from "lucide-react";
import Button from "../../components/ui/Button";
import Input from "../../components/ui/Input";
import toast from "react-hot-toast";

export const Register = () => {
  const { register, isAuthenticated } = useAuth();
  const navigate = useNavigate();

  const [formData, setFormData] = useState({
    name: "",
    email: "",
    password: "",
    confirmPassword: "",
  });
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
    if (error) setError("");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (!formData.name.trim() || !formData.email.trim() || !formData.password) {
      setError("Please fill in all required fields.");
      return;
    }

    if (formData.password.length < 6) {
      setError("Password must be at least 6 characters long.");
      return;
    }

    if (formData.password !== formData.confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setIsLoading(true);
    try {
      const result = await register({
        name: formData.name.trim(),
        email: formData.email.trim().toLowerCase(),
        password: formData.password,
      });

      if (result.success) {
        toast.success("Account created successfully!");
        navigate("/dashboard", { replace: true });
      }
    } catch (err) {
      setError(err.message || "Failed to create account. Please try again.");
      toast.error(err.message || "Registration failed");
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
          Create an Account
        </h2>
        <p className="mt-1.5 text-xs text-[#3F524A]">
          Start verifying product label compliance under Legal Metrology standards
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
              label="Full Name"
              name="name"
              type="text"
              required
              placeholder="e.g. Rahul Sharma"
              icon={User}
              value={formData.name}
              onChange={handleChange}
            />

            <Input
              label="Work Email"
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
                label="Password (min 6 characters)"
                name="password"
                type={showPassword ? "text" : "password"}
                required
                autoComplete="new-password"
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

            <Input
              label="Confirm Password"
              name="confirmPassword"
              type={showPassword ? "text" : "password"}
              required
              autoComplete="new-password"
              placeholder="••••••••"
              icon={Lock}
              value={formData.confirmPassword}
              onChange={handleChange}
            />

            <div className="pt-2">
              <Button
                type="submit"
                variant="primary"
                className="w-full justify-center py-2.5"
                isLoading={isLoading}
              >
                Create Account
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
            onSuccess={() => navigate("/dashboard", { replace: true })}
            onError={(msg) => setError(msg)}
          />

          <div className="mt-6 pt-6 border-t border-[#E3EAE6] text-center">
            <p className="text-xs text-[#3F524A]">
              Already have an account?{" "}
              <Link
                to="/login"
                className="font-semibold text-[#047857] hover:text-[#065f46] inline-flex items-center gap-1 ml-1"
              >
                Sign in here <ArrowRight className="w-3 h-3" />
              </Link>
            </p>
          </div>
        </div>
      </div>
      </div>
    </div>
  );
};

export default Register;
